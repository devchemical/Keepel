-- Changes only the mileage of a vehicle, for agents (ADR 0007). `vehicle.update` replaces every field: an agent that
-- read the vehicle earlier would undo what the owner changed in the meantime.
CREATE FUNCTION keepel_private.set_vehicle_mileage(p_operation_id uuid, p_vehicle_id uuid, p_mileage integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  request jsonb := jsonb_build_object('action', 'vehicle.set_mileage', 'id', p_vehicle_id, 'values', jsonb_build_object('mileage', p_mileage));
  prior keepel_private.data_operations;
  previous integer;
  vehicle public.vehicles;
  receipt jsonb;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF p_operation_id IS NULL OR p_vehicle_id IS NULL OR p_mileage IS NULL OR p_mileage < 0 THEN
    RAISE EXCEPTION 'Invalid operation';
  END IF;
  -- The same lock and receipts as mutate_data: an operation id is used once, whatever it does.
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text || p_operation_id::text, 0));
  SELECT * INTO prior FROM keepel_private.data_operations WHERE user_id = actor AND operation_id = p_operation_id;
  IF FOUND THEN
    IF prior.request IS DISTINCT FROM request THEN RAISE EXCEPTION 'Operation identity already used'; END IF;
    RETURN prior.result;
  END IF;
  SELECT mileage INTO previous FROM public.vehicles WHERE id = p_vehicle_id AND user_id = actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vehicle unavailable' USING ERRCODE = '42501'; END IF;
  UPDATE public.vehicles SET mileage = p_mileage, updated_at = now() WHERE id = p_vehicle_id AND user_id = actor
    RETURNING * INTO vehicle;
  receipt := jsonb_build_object('operation_id', p_operation_id, 'action', 'vehicle.set_mileage', 'row', to_jsonb(vehicle),
    'previous_mileage', previous);
  INSERT INTO keepel_private.data_operations VALUES (actor, p_operation_id, request, receipt);
  RETURN receipt;
END $$;

CREATE FUNCTION public.set_vehicle_mileage(p_operation_id uuid, p_vehicle_id uuid, p_mileage integer)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT keepel_private.set_vehicle_mileage(p_operation_id, p_vehicle_id, p_mileage);
$$;

REVOKE ALL ON FUNCTION keepel_private.set_vehicle_mileage(uuid, uuid, integer), public.set_vehicle_mileage(uuid, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION keepel_private.set_vehicle_mileage(uuid, uuid, integer), public.set_vehicle_mileage(uuid, uuid, integer) TO authenticated;
