-- What the odometer of a vehicle showed on a day. `vehicles` only keeps the last figure, and the home page shows how it
-- got there. The mileage of each maintenance is not repeated here: it is read from its record.
CREATE TABLE public.mileage_readings (
  vehicle_id uuid NOT NULL,
  user_id uuid NOT NULL,
  read_on date NOT NULL,
  mileage integer NOT NULL,
  CONSTRAINT mileage_readings_pkey PRIMARY KEY (vehicle_id, read_on),
  CONSTRAINT mileage_readings_vehicle_owner FOREIGN KEY (vehicle_id, user_id)
    REFERENCES public.vehicles(id, user_id) ON DELETE CASCADE,
  CONSTRAINT mileage_readings_positive CHECK (mileage > 0)
);
CREATE INDEX mileage_readings_account_idx ON public.mileage_readings (user_id, read_on);
-- Tells whether a reading came with a maintenance.
CREATE INDEX idx_maintenance_vehicle_mileage ON public.maintenance_records (vehicle_id, mileage) WHERE mileage > 0;

ALTER TABLE public.mileage_readings ENABLE ROW LEVEL SECURITY;
CREATE POLICY mileage_readings_select_own ON public.mileage_readings FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.mileage_readings TO authenticated;

-- Whatever changes the mileage of a vehicle: its form, a maintenance or an agent. Nobody writes here directly.
-- The day is the one of the server (UTC), as no caller but the maintenance batch sends its own. Zero is what a vehicle
-- without a known mileage has always been given, so it is not a reading.
CREATE FUNCTION keepel_private.record_mileage_reading() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.mileage IS NOT DISTINCT FROM OLD.mileage THEN RETURN NULL; END IF;
  INSERT INTO public.mileage_readings (vehicle_id, user_id, read_on, mileage)
    VALUES (NEW.id, NEW.user_id, current_date, NEW.mileage)
    ON CONFLICT (vehicle_id, read_on) DO UPDATE SET mileage = excluded.mileage;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION keepel_private.record_mileage_reading() FROM PUBLIC;
CREATE TRIGGER record_mileage_reading AFTER INSERT OR UPDATE OF mileage ON public.vehicles
FOR EACH ROW WHEN (NEW.mileage > 0) EXECUTE FUNCTION keepel_private.record_mileage_reading();

-- The vehicles there already are. When their mileage was written down is not known, only when they last changed.
INSERT INTO public.mileage_readings (vehicle_id, user_id, read_on, mileage)
  SELECT id, user_id, coalesce(updated_at, created_at, now())::date, mileage FROM public.vehicles WHERE mileage > 0;
