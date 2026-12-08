-- One-off export of the Supabase project as a single JSON document, for scripts/import-supabase-export.ts.
-- Run with psql against the Supabase database and write the output straight to a private file:
--   psql "$SUPABASE_DB_URL" -X -A -t -f scripts/supabase-export.sql -o keepel-export.json
-- The output contains bcrypt password hashes: keep it out of the repository, chats and logs.
SELECT jsonb_build_object(
  'format', 'keepel-supabase-export/1',
  'exported_at', now(),
  'users', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id,
      'email', lower(u.email),
      'encrypted_password', nullif(u.encrypted_password, ''),
      'email_confirmed_at', u.email_confirmed_at,
      'name', coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
                       nullif(btrim(u.raw_user_meta_data->>'name'), '')),
      'image', coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
      'created_at', u.created_at,
      'updated_at', u.updated_at
    ) ORDER BY u.created_at), '[]'::jsonb)
    FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
    WHERE u.deleted_at IS NULL AND u.email IS NOT NULL
  ),
  'identities', (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'user_id', i.user_id,
      'provider', i.provider,
      'provider_id', i.provider_id,
      'created_at', i.created_at,
      'updated_at', i.updated_at
    )), '[]'::jsonb)
    FROM auth.identities i WHERE i.provider <> 'email'
  ),
  'vehicles', (SELECT coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb) FROM public.vehicles v),
  'maintenance_records', (SELECT coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) FROM public.maintenance_records m),
  'scheduled_services', (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM public.scheduled_services s),
  'maintenance_operations', (SELECT coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb) FROM keepel_private.maintenance_operations o),
  'data_operations', (SELECT coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb) FROM keepel_private.data_operations o)
);
