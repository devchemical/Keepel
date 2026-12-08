-- Baseline for the self-hosted database (ADR 0005). It consolidates the final state of
-- scripts/001–010 from the Supabase era and replaces Supabase Auth with Better Auth tables.
--
-- Roles:
--   keepel_app     LOGIN role used by the Next.js server. It owns no data and only reaches
--                  application rows after `SET LOCAL ROLE authenticated` (no inheritance).
--   authenticated  NOLOGIN role that every private request runs as. RLS policies and the
--                  narrow SECURITY DEFINER functions scope it with auth.uid().
-- auth.uid() reads the verified user id that the server sets per transaction.

-- Roles are cluster-wide: another database in the same cluster may already have created them.
DO $$
BEGIN
  BEGIN
    CREATE ROLE authenticated NOLOGIN;
  EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
  END;
  BEGIN
    CREATE ROLE keepel_app LOGIN;
  EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
  END;
END $$;
GRANT authenticated TO keepel_app WITH INHERIT FALSE, SET TRUE;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO authenticated;

-- ---------------------------------------------------------------------------
-- Authentication (Better Auth). Only keepel_app reads or writes these tables.
-- ---------------------------------------------------------------------------
CREATE SCHEMA auth;
REVOKE ALL ON SCHEMA auth FROM PUBLIC;
GRANT USAGE ON SCHEMA auth TO keepel_app, authenticated;

CREATE TABLE auth."user" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL,
  "image" text,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE auth."session" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid NOT NULL REFERENCES auth."user" ("id") ON DELETE CASCADE
);
CREATE TABLE auth."account" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" uuid NOT NULL REFERENCES auth."user" ("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  UNIQUE ("providerId", "accountId")
);
CREATE TABLE auth."verification" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX "session_userId_idx" ON auth."session" ("userId");
CREATE INDEX "account_userId_idx" ON auth."account" ("userId");
CREATE INDEX "verification_identifier_idx" ON auth."verification" ("identifier");
GRANT SELECT, INSERT, UPDATE, DELETE ON auth."user", auth."session", auth."account", auth."verification" TO keepel_app;

-- The verified account for this transaction; NULL when the server set none.
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT nullif(current_setting('keepel.user_id', true), '')::uuid
$$;
REVOKE ALL ON FUNCTION auth.uid() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

-- ---------------------------------------------------------------------------
-- Application data
-- ---------------------------------------------------------------------------
CREATE TABLE public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  make text NOT NULL,
  model text NOT NULL,
  year integer NOT NULL,
  license_plate text,
  vin text,
  color text,
  mileage integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT vehicles_identity_nonempty CHECK (make ~ '[^[:space:]]' AND model ~ '[^[:space:]]'),
  CONSTRAINT vehicles_year_range CHECK (year BETWEEN 1 AND 9999),
  CONSTRAINT vehicles_mileage_nonnegative CHECK (mileage >= 0),
  CONSTRAINT vehicles_id_user_unique UNIQUE (id, user_id)
);

CREATE TABLE public.maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  type text NOT NULL,
  description text,
  cost numeric,
  mileage integer,
  service_date date NOT NULL,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT maintenance_id_vehicle_user_unique UNIQUE (id, vehicle_id, user_id),
  CONSTRAINT maintenance_vehicle_owner FOREIGN KEY (vehicle_id, user_id)
    REFERENCES public.vehicles(id, user_id) ON DELETE CASCADE,
  CONSTRAINT maintenance_cost_precision CHECK (cost = round(cost, 2)),
  CONSTRAINT maintenance_cost_nonnegative CHECK (cost BETWEEN 0 AND 99999999.99),
  CONSTRAINT maintenance_mileage_nonnegative CHECK (mileage >= 0),
  CONSTRAINT maintenance_day_range CHECK (service_date BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  CONSTRAINT maintenance_records_known_type CHECK (type IN ('oil_change', 'tire_rotation', 'brake_service',
    'transmission', 'engine_tune', 'battery', 'air_filter', 'coolant', 'spark_plugs', 'belts_hoses',
    'suspension', 'exhaust', 'other'))
);

CREATE TABLE public.scheduled_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  type text NOT NULL,
  description text,
  scheduled_date date,
  scheduled_mileage integer,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  notes text,
  completed_record_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT scheduled_vehicle_owner FOREIGN KEY (vehicle_id, user_id)
    REFERENCES public.vehicles(id, user_id) ON DELETE CASCADE,
  CONSTRAINT scheduled_mileage_nonnegative CHECK (scheduled_mileage >= 0),
  CONSTRAINT scheduled_day_range CHECK (scheduled_date BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
  CONSTRAINT scheduled_completion_state CHECK ((status = 'completed') = (completed_record_id IS NOT NULL)),
  CONSTRAINT scheduled_completion_vehicle FOREIGN KEY (completed_record_id, vehicle_id, user_id)
    REFERENCES public.maintenance_records(id, vehicle_id, user_id)
    ON DELETE SET NULL (completed_record_id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT scheduled_services_known_type CHECK (type IN ('oil_change', 'tire_rotation', 'brake_service',
    'transmission', 'engine_tune', 'battery', 'air_filter', 'coolant', 'spark_plugs', 'belts_hoses',
    'suspension', 'exhaust', 'other')),
  CONSTRAINT scheduled_services_requires_criterion CHECK (scheduled_date IS NOT NULL OR scheduled_mileage IS NOT NULL)
);

-- Equality scope precedes the stable history ordering; separate account and vehicle paths.
CREATE INDEX idx_maintenance_account_history ON public.maintenance_records(user_id, service_date DESC, id DESC);
CREATE INDEX idx_maintenance_vehicle_history ON public.maintenance_records(user_id, vehicle_id, service_date DESC, id DESC);
CREATE INDEX maintenance_vehicle_owner_idx ON public.maintenance_records(vehicle_id, user_id);
CREATE INDEX idx_vehicles_account_id ON public.vehicles(user_id, id);
CREATE INDEX idx_scheduled_services_user_status ON public.scheduled_services(user_id, status);
CREATE INDEX idx_scheduled_services_pending_date ON public.scheduled_services(scheduled_date) WHERE status = 'pending';
CREATE INDEX idx_scheduled_pending_account_id ON public.scheduled_services(user_id, id) WHERE status = 'pending';
CREATE INDEX scheduled_vehicle_owner_idx ON public.scheduled_services(vehicle_id, user_id);
CREATE INDEX scheduled_completion_idx ON public.scheduled_services(completed_record_id, vehicle_id, user_id);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_services ENABLE ROW LEVEL SECURITY;

-- Reads are direct; every write goes through the receipt functions below.
CREATE POLICY vehicles_select_own ON public.vehicles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY maintenance_records_select_own ON public.maintenance_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY scheduled_services_select_own ON public.scheduled_services FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.vehicles, public.maintenance_records, public.scheduled_services TO authenticated;

-- Clearing a deleted completion preserves the forecast as pending.
CREATE FUNCTION public.clear_deleted_completion()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.completed_record_id IS NOT NULL AND NEW.completed_record_id IS NULL THEN
    NEW.status := 'pending';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER clear_deleted_completion BEFORE UPDATE ON public.scheduled_services
FOR EACH ROW EXECUTE FUNCTION public.clear_deleted_completion();
REVOKE ALL ON FUNCTION public.clear_deleted_completion() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Immutable operation receipts, reachable only through the narrow functions.
-- ---------------------------------------------------------------------------
CREATE SCHEMA keepel_private;
REVOKE ALL ON SCHEMA keepel_private FROM PUBLIC;
GRANT USAGE ON SCHEMA keepel_private TO authenticated;

CREATE TABLE keepel_private.maintenance_operations (
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  request jsonb NOT NULL,
  result jsonb NOT NULL,
  PRIMARY KEY (user_id, operation_id)
);
CREATE TABLE keepel_private.data_operations (
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  request jsonb NOT NULL,
  result jsonb NOT NULL,
  PRIMARY KEY (user_id, operation_id)
);
ALTER TABLE keepel_private.maintenance_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE keepel_private.data_operations ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION keepel_private.create_maintenance_batch(
  p_operation_id uuid, p_vehicle_id uuid, p_today text, p_batch jsonb, p_completion jsonb DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  request jsonb := jsonb_build_object('vehicle_id', p_vehicle_id, 'today', p_today, 'batch', p_batch, 'completion', p_completion);
  prior keepel_private.maintenance_operations;
  vehicle public.vehicles;
  forecast public.scheduled_services;
  intervention public.maintenance_records;
  services jsonb := '[]';
  item jsonb;
  day date;
  today date;
  batch_mileage integer;
  completion_index integer;
  completion_record uuid;
  receipt jsonb;
  row_index integer := 0;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF p_operation_id IS NULL OR p_vehicle_id IS NULL THEN RAISE EXCEPTION 'Operation and vehicle required'; END IF;
  -- Serialize identical operations even if a caller changes the vehicle.
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text || p_operation_id::text, 0));
  SELECT * INTO prior FROM keepel_private.maintenance_operations WHERE user_id = actor AND operation_id = p_operation_id;
  IF FOUND THEN
    IF prior.request IS DISTINCT FROM request THEN RAISE EXCEPTION 'Operation identity already used for a different request'; END IF;
    RETURN prior.result;
  END IF;
  IF jsonb_typeof(p_batch) IS DISTINCT FROM 'object' OR
     p_batch - ARRAY['service_date','mileage','notes','services'] <> '{}'::jsonb OR
     jsonb_typeof(p_batch->'services') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid maintenance batch';
  END IF;
  IF p_today IS NULL OR p_today !~ '^\d{4}-\d{2}-\d{2}$' OR
     coalesce(p_batch->>'service_date', '') !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Invalid calendar day'; END IF;
  today := p_today::date;
  day := (p_batch->>'service_date')::date;
  IF today NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' OR day NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' THEN RAISE EXCEPTION 'Invalid calendar day'; END IF;
  IF p_batch->'mileage' IS NOT NULL AND p_batch->'mileage' <> 'null'::jsonb THEN
    IF jsonb_typeof(p_batch->'mileage') <> 'number' OR (p_batch->>'mileage')::numeric < 0 OR
       trunc((p_batch->>'mileage')::numeric) <> (p_batch->>'mileage')::numeric THEN RAISE EXCEPTION 'Invalid mileage'; END IF;
    batch_mileage := (p_batch->>'mileage')::numeric::integer;
  END IF;
  IF p_batch->'notes' IS NOT NULL AND jsonb_typeof(p_batch->'notes') NOT IN ('string', 'null') THEN RAISE EXCEPTION 'Invalid notes'; END IF;
  IF jsonb_array_length(p_batch->'services') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'A batch requires 1 to 100 services'; END IF;
  SELECT * INTO vehicle FROM public.vehicles WHERE id = p_vehicle_id AND user_id = actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vehicle unavailable' USING ERRCODE = '42501'; END IF;
  IF p_completion IS NOT NULL AND p_completion <> 'null'::jsonb THEN
    IF jsonb_typeof(p_completion) <> 'object' OR p_completion - ARRAY['scheduled_service_id','service_index'] <> '{}'::jsonb OR
       jsonb_typeof(p_completion->'service_index') IS DISTINCT FROM 'number' OR
       (p_completion->>'service_index') !~ '^\d+$' OR day > today THEN RAISE EXCEPTION 'Invalid completion'; END IF;
    completion_index := (p_completion->>'service_index')::integer;
    IF completion_index >= jsonb_array_length(p_batch->'services') THEN RAISE EXCEPTION 'Invalid completion row'; END IF;
    SELECT * INTO forecast FROM public.scheduled_services WHERE id = (p_completion->>'scheduled_service_id')::uuid AND vehicle_id = p_vehicle_id AND user_id = actor AND status = 'pending' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pending schedule unavailable'; END IF;
  END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_batch->'services') LOOP
    IF jsonb_typeof(item) <> 'object' OR item - ARRAY['type','description','cost'] <> '{}'::jsonb OR
       jsonb_typeof(item->'type') IS DISTINCT FROM 'string' OR
       (item->'description' IS NOT NULL AND jsonb_typeof(item->'description') NOT IN ('string','null')) OR
       (item->'cost' IS NOT NULL AND jsonb_typeof(item->'cost') NOT IN ('number','null')) THEN
      RAISE EXCEPTION 'Invalid service at row %', row_index + 1;
    END IF;
    INSERT INTO public.maintenance_records (vehicle_id, user_id, type, description, cost, mileage, service_date, notes)
    VALUES (p_vehicle_id, actor, item->>'type', nullif(btrim(item->>'description'), ''), (item->>'cost')::numeric, batch_mileage, day, nullif(btrim(p_batch->>'notes'), ''))
    RETURNING * INTO intervention;
    services := services || jsonb_build_array(to_jsonb(intervention));
    IF row_index = completion_index THEN completion_record := intervention.id; END IF;
    row_index := row_index + 1;
  END LOOP;
  IF completion_record IS NOT NULL THEN
    UPDATE public.scheduled_services SET status = 'completed', completed_record_id = completion_record, updated_at = now() WHERE id = forecast.id RETURNING * INTO forecast;
  END IF;
  IF day <= today AND batch_mileage IS NOT NULL THEN
    UPDATE public.vehicles SET mileage = greatest(coalesce(public.vehicles.mileage, 0), batch_mileage), updated_at = now() WHERE id = vehicle.id RETURNING * INTO vehicle;
  END IF;
  receipt := jsonb_build_object('operation_id', p_operation_id, 'records', services, 'vehicle', to_jsonb(vehicle), 'scheduled_service', CASE WHEN completion_record IS NOT NULL THEN to_jsonb(forecast) ELSE 'null'::jsonb END);
  INSERT INTO keepel_private.maintenance_operations VALUES (actor, p_operation_id, request, receipt);
  RETURN receipt;
END $$;

CREATE FUNCTION keepel_private.get_maintenance_batch_operation(p_operation_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT result FROM keepel_private.maintenance_operations WHERE user_id = auth.uid() AND operation_id = p_operation_id);
END $$;

CREATE FUNCTION keepel_private.mutate_data(p_operation_id uuid, p_action text, p_id uuid, p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  request jsonb := jsonb_build_object('action', p_action, 'id', p_id, 'values', p_values);
  prior keepel_private.data_operations;
  v public.vehicles;
  m public.maintenance_records;
  s public.scheduled_services;
  result_row jsonb;
  receipt jsonb;
  allowed text[];
  key text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF p_operation_id IS NULL OR p_id IS NULL OR p_action IS NULL OR jsonb_typeof(p_values) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid operation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text || p_operation_id::text, 0));
  SELECT * INTO prior FROM keepel_private.data_operations WHERE user_id = actor AND operation_id = p_operation_id;
  IF FOUND THEN
    IF prior.request IS DISTINCT FROM request THEN RAISE EXCEPTION 'Operation identity already used'; END IF;
    RETURN prior.result;
  END IF;
  CASE p_action
    WHEN 'vehicle.create', 'vehicle.update' THEN allowed := ARRAY['make','model','year','license_plate','vin','color','mileage'];
    WHEN 'maintenance.update' THEN allowed := ARRAY['type','description','cost','mileage','service_date','notes'];
    WHEN 'schedule.create' THEN allowed := ARRAY['vehicle_id','type','description','scheduled_date','scheduled_mileage','notes'];
    WHEN 'schedule.update' THEN allowed := ARRAY['type','description','scheduled_date','scheduled_mileage','notes'];
    WHEN 'vehicle.delete', 'maintenance.delete', 'schedule.cancel' THEN allowed := ARRAY[]::text[];
    ELSE RAISE EXCEPTION 'Unknown operation';
  END CASE;
  IF p_values - allowed <> '{}'::jsonb THEN RAISE EXCEPTION 'Unexpected fields'; END IF;
  IF p_action NOT IN ('vehicle.delete','maintenance.delete','schedule.cancel') THEN
    -- Complete editor payloads prevent accidental NULL/omission discrepancies.
    IF NOT p_values ?& allowed THEN RAISE EXCEPTION 'Incomplete values'; END IF;
  END IF;
  FOREACH key IN ARRAY ARRAY['mileage','scheduled_mileage','year','cost'] LOOP
    IF p_values ? key AND p_values->key <> 'null'::jsonb THEN
      IF jsonb_typeof(p_values->key) <> 'number' OR (p_values->>key)::numeric < 0 OR
        (key <> 'cost' AND trunc((p_values->>key)::numeric) <> (p_values->>key)::numeric) THEN
        RAISE EXCEPTION 'Invalid numeric value';
      END IF;
    END IF;
  END LOOP;
  FOREACH key IN ARRAY ARRAY['make','model','license_plate','vin','color','type','description','notes','service_date','scheduled_date','vehicle_id'] LOOP
    IF p_values ? key AND jsonb_typeof(p_values->key) NOT IN ('string','null') THEN RAISE EXCEPTION 'Invalid text'; END IF;
  END LOOP;
  FOREACH key IN ARRAY ARRAY['service_date','scheduled_date'] LOOP
    IF p_values ? key AND p_values->key <> 'null'::jsonb AND (p_values->>key) !~ '^\d{4}-\d{2}-\d{2}$' THEN
      RAISE EXCEPTION 'Invalid calendar day';
    END IF;
  END LOOP;
  IF p_action IN ('schedule.create','schedule.update') AND
    coalesce(p_values->>'scheduled_date', p_values->>'scheduled_mileage') IS NULL THEN
    RAISE EXCEPTION 'A schedule requires a date or mileage';
  END IF;
  IF p_action = 'vehicle.create' THEN
    v := jsonb_populate_record(NULL::public.vehicles, p_values);
    INSERT INTO public.vehicles(id,user_id,make,model,year,license_plate,vin,color,mileage)
      VALUES(p_id,actor,v.make,v.model,v.year,v.license_plate,v.vin,v.color,v.mileage) RETURNING * INTO v;
    result_row := to_jsonb(v);
  ELSIF p_action = 'vehicle.update' THEN
    v := jsonb_populate_record(NULL::public.vehicles, p_values);
    UPDATE public.vehicles SET make=v.make,model=v.model,year=v.year,license_plate=v.license_plate,vin=v.vin,color=v.color,mileage=v.mileage,updated_at=now()
      WHERE id=p_id AND user_id=actor RETURNING * INTO v;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected vehicle'; END IF;
    result_row := to_jsonb(v);
  ELSIF p_action = 'vehicle.delete' THEN
    DELETE FROM public.vehicles WHERE id=p_id AND user_id=actor RETURNING * INTO v;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected vehicle'; END IF;
    result_row := to_jsonb(v);
  ELSIF p_action = 'maintenance.update' THEN
    m := jsonb_populate_record(NULL::public.maintenance_records, p_values);
    UPDATE public.maintenance_records SET type=m.type,description=m.description,cost=m.cost,mileage=m.mileage,service_date=m.service_date,notes=m.notes,updated_at=now()
      WHERE id=p_id AND user_id=actor RETURNING * INTO m;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected maintenance'; END IF;
    result_row := to_jsonb(m);
  ELSIF p_action = 'maintenance.delete' THEN
    DELETE FROM public.maintenance_records WHERE id=p_id AND user_id=actor RETURNING * INTO m;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected maintenance'; END IF;
    result_row := to_jsonb(m);
  ELSIF p_action = 'schedule.create' THEN
    s := jsonb_populate_record(NULL::public.scheduled_services, p_values);
    IF NOT EXISTS(SELECT 1 FROM public.vehicles WHERE id=s.vehicle_id AND user_id=actor) THEN RAISE EXCEPTION 'Vehicle unavailable' USING ERRCODE='42501'; END IF;
    INSERT INTO public.scheduled_services(id,user_id,vehicle_id,type,description,scheduled_date,scheduled_mileage,notes,status)
      VALUES(p_id,actor,s.vehicle_id,s.type,s.description,s.scheduled_date,s.scheduled_mileage,s.notes,'pending') RETURNING * INTO s;
    result_row := to_jsonb(s);
  ELSIF p_action = 'schedule.update' THEN
    s := jsonb_populate_record(NULL::public.scheduled_services, p_values);
    UPDATE public.scheduled_services SET type=s.type,description=s.description,scheduled_date=s.scheduled_date,scheduled_mileage=s.scheduled_mileage,notes=s.notes,updated_at=now()
      WHERE id=p_id AND user_id=actor AND status='pending' RETURNING * INTO s;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected pending schedule'; END IF;
    result_row := to_jsonb(s);
  ELSIF p_action = 'schedule.cancel' THEN
    UPDATE public.scheduled_services SET status='cancelled',completed_record_id=NULL,updated_at=now()
      WHERE id=p_id AND user_id=actor AND status='pending' RETURNING * INTO s;
    IF NOT FOUND THEN RAISE EXCEPTION 'No affected pending schedule'; END IF;
    result_row := to_jsonb(s);
  END IF;
  receipt := jsonb_build_object('operation_id',p_operation_id,'action',p_action,'row',result_row);
  INSERT INTO keepel_private.data_operations VALUES(actor,p_operation_id,request,receipt);
  RETURN receipt;
END $$;

CREATE FUNCTION keepel_private.get_data_operation(p_operation_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  RETURN (SELECT result FROM keepel_private.data_operations WHERE user_id=auth.uid() AND operation_id=p_operation_id);
END $$;

-- Public entry points are invoker wrappers; only the private definers touch receipts.
CREATE FUNCTION public.create_maintenance_batch(p_operation_id uuid, p_vehicle_id uuid, p_today text, p_batch jsonb, p_completion jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT keepel_private.create_maintenance_batch(p_operation_id, p_vehicle_id, p_today, p_batch, p_completion);
$$;
CREATE FUNCTION public.get_maintenance_batch_operation(p_operation_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT keepel_private.get_maintenance_batch_operation(p_operation_id);
$$;
CREATE FUNCTION public.mutate_data(p_operation_id uuid, p_action text, p_id uuid, p_values jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT keepel_private.mutate_data(p_operation_id, p_action, p_id, p_values);
$$;
CREATE FUNCTION public.get_data_operation(p_operation_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT keepel_private.get_data_operation(p_operation_id);
$$;

-- A scalar aggregate; NULL costs contribute zero and the count includes every record.
CREATE FUNCTION public.maintenance_totals(p_vehicle_id uuid DEFAULT NULL)
RETURNS TABLE(record_count bigint, total_cost numeric)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  -- Separate statements avoid a generic optional-filter plan scanning the whole account.
  IF p_vehicle_id IS NULL THEN
    RETURN QUERY SELECT count(*), coalesce(sum(cost), 0)
      FROM public.maintenance_records WHERE user_id = (SELECT auth.uid());
  ELSE
    RETURN QUERY SELECT count(*), coalesce(sum(cost), 0)
      FROM public.maintenance_records WHERE user_id = (SELECT auth.uid()) AND vehicle_id = p_vehicle_id;
  END IF;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA keepel_private FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_maintenance_batch(uuid, uuid, text, jsonb, jsonb), public.get_maintenance_batch_operation(uuid),
  public.mutate_data(uuid, text, uuid, jsonb), public.get_data_operation(uuid), public.maintenance_totals(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION keepel_private.create_maintenance_batch(uuid, uuid, text, jsonb, jsonb),
  keepel_private.get_maintenance_batch_operation(uuid), keepel_private.mutate_data(uuid, text, uuid, jsonb),
  keepel_private.get_data_operation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_maintenance_batch(uuid, uuid, text, jsonb, jsonb), public.get_maintenance_batch_operation(uuid),
  public.mutate_data(uuid, text, uuid, jsonb), public.get_data_operation(uuid), public.maintenance_totals(uuid) TO authenticated;
