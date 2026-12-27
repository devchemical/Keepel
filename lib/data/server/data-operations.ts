import type { Queryable } from "@/lib/db/user-transaction"
import type { DataApiArgs, DataApiRequest } from "@/lib/data/data-api-contract"

/**
 * SQL for every Data API operation. It runs inside `withUserTransaction`, so `auth.uid()` is the
 * verified account; explicit owner filters keep plans index-friendly and RLS stays defense in depth.
 * Rows are serialized by Postgres (`to_jsonb`) so dates, timestamps and numerics keep the JSON shapes
 * the browser contracts already validate.
 */
const VEHICLE_FIELDS = "id,user_id,make,model,year,license_plate,vin,color,mileage,created_at,updated_at"
const HISTORY_FIELDS = "id,user_id,vehicle_id,type,description,cost,mileage,service_date,notes,created_at,updated_at"
const SCHEDULE_FIELDS =
  "id,user_id,vehicle_id,type,description,scheduled_date,scheduled_mileage,status,notes,completed_record_id,created_at,updated_at"

async function jsonRows(db: Queryable, sql: string, values: unknown[] = [], order = "") {
  const result = await db.query<{ rows: unknown[] }>(
    `SELECT coalesce(jsonb_agg(to_jsonb(r) ${order}), '[]'::jsonb) AS rows FROM (${sql}) r`,
    values
  )
  return result.rows[0]?.rows ?? []
}

async function jsonValue(db: Queryable, sql: string, values: unknown[]) {
  const result = await db.query<{ value: unknown }>(`SELECT (${sql}) AS value`, values)
  return result.rows[0]?.value ?? null
}

function readHistory(db: Queryable, { vehicleId, type, cursor, limit }: DataApiArgs<"history">) {
  const values: unknown[] = [limit]
  let filters = ""
  if (vehicleId) {
    values.push(vehicleId)
    filters += ` AND vehicle_id = $${values.length}`
  }
  if (type) {
    values.push(type)
    filters += ` AND type = $${values.length}`
  }
  if (cursor) {
    values.push(cursor.service_date, cursor.id)
    const day = `$${values.length - 1}::date`
    const id = `$${values.length}::uuid`
    // Lexicographic descending keyset: dates alone would skip tied records.
    filters += ` AND (service_date < ${day} OR (service_date = ${day} AND id < ${id}))`
  }
  return jsonRows(
    db,
    `SELECT ${HISTORY_FIELDS} FROM public.maintenance_records
     WHERE user_id = auth.uid()${filters} ORDER BY service_date DESC, id DESC LIMIT $1`,
    values,
    "ORDER BY r.service_date DESC, r.id DESC"
  )
}

async function readTotals(db: Queryable) {
  const result = await db.query<{ totals: unknown }>("SELECT to_jsonb(t) AS totals FROM public.maintenance_totals() t")
  return result.rows[0]?.totals ?? null
}

/** The days with maintenance of each vehicle: from the first of January of any time zone, and some months before. */
function readActivity(db: Queryable) {
  return jsonRows(
    db,
    `SELECT vehicle_id, service_date, coalesce(sum(cost), 0) AS total_cost FROM public.maintenance_records
     WHERE user_id = auth.uid() AND service_date >= (current_date - interval '14 months')::date
     GROUP BY vehicle_id, service_date`,
    [],
    "ORDER BY r.service_date, r.vehicle_id"
  )
}

/**
 * What each odometer showed and when, with room before the longest range shown, one year. A maintenance written down
 * days later also changes the mileage of its vehicle that day: the reading it leaves then is not another one.
 */
function readMileageReadings(db: Queryable) {
  return jsonRows(
    db,
    `SELECT vehicle_id, day, max(mileage) AS mileage FROM (
       SELECT vehicle_id, service_date AS day, mileage FROM public.maintenance_records
       WHERE user_id = auth.uid() AND mileage > 0
       UNION ALL
       SELECT vehicle_id, read_on, mileage FROM public.mileage_readings reading
       WHERE user_id = auth.uid() AND NOT EXISTS (
         SELECT 1 FROM public.maintenance_records record
         WHERE record.user_id = auth.uid() AND record.vehicle_id = reading.vehicle_id
           AND record.mileage = reading.mileage AND record.service_date <= reading.read_on
       )
     ) known WHERE day >= (current_date - interval '18 months')::date GROUP BY vehicle_id, day`,
    [],
    "ORDER BY r.vehicle_id, r.day"
  )
}

/** SQL NULL, not JSON `null`, keeps receipt request identities stable for absent arguments. */
function jsonArgument(value: unknown) {
  return value === undefined || value === null ? null : JSON.stringify(value)
}

export async function runDataOperation(db: Queryable, request: DataApiRequest): Promise<unknown> {
  switch (request.op) {
    case "snapshot": {
      const vehicles = await jsonRows(db, `SELECT ${VEHICLE_FIELDS} FROM public.vehicles WHERE user_id = auth.uid()`)
      const maintenanceRecords = await readHistory(db, { limit: 5 })
      const scheduledServices = await jsonRows(
        db,
        `SELECT ${SCHEDULE_FIELDS} FROM public.scheduled_services WHERE user_id = auth.uid() AND status = 'pending'`,
        [],
        "ORDER BY r.id"
      )
      const totals = await readTotals(db)
      const activity = await readActivity(db)
      const mileageReadings = await readMileageReadings(db)
      return { vehicles, maintenanceRecords, scheduledServices, totals, activity, mileageReadings }
    }
    case "history":
      return readHistory(db, request.args)
    case "maintenance_summary":
      return jsonRows(
        db,
        `SELECT extract(year FROM service_date)::int AS year, type, count(*) AS record_count,
           coalesce(sum(cost), 0) AS total_cost
         FROM public.maintenance_records WHERE user_id = auth.uid() AND vehicle_id = $1 GROUP BY 1, 2`,
        [request.args.vehicleId],
        "ORDER BY r.year DESC, r.type"
      )
    case "completed_forecast": {
      const [forecast] = await jsonRows(
        db,
        `SELECT type, scheduled_date FROM public.scheduled_services
         WHERE user_id = auth.uid() AND completed_record_id = $1 AND status = 'completed' LIMIT 1`,
        [request.args.recordId]
      )
      return forecast ?? null
    }
    case "mutate_data": {
      const { p_operation_id, p_action, p_id, p_values } = request.args
      return jsonValue(db, "public.mutate_data($1, $2, $3, $4::jsonb)", [
        p_operation_id,
        p_action,
        p_id,
        JSON.stringify(p_values),
      ])
    }
    case "get_data_operation":
      return jsonValue(db, "public.get_data_operation($1)", [request.args.p_operation_id])
    case "set_vehicle_mileage": {
      const { p_operation_id, p_vehicle_id, p_mileage } = request.args
      return jsonValue(db, "public.set_vehicle_mileage($1, $2, $3)", [p_operation_id, p_vehicle_id, p_mileage])
    }
    case "create_maintenance_batch": {
      const { p_operation_id, p_vehicle_id, p_today, p_batch, p_completion } = request.args
      return jsonValue(db, "public.create_maintenance_batch($1, $2, $3, $4::jsonb, $5::jsonb)", [
        p_operation_id,
        p_vehicle_id,
        p_today,
        jsonArgument(p_batch),
        jsonArgument(p_completion),
      ])
    }
    case "get_maintenance_batch_operation":
      return jsonValue(db, "public.get_maintenance_batch_operation($1)", [request.args.p_operation_id])
  }
}
