-- Personal tokens let an agent act for an account without its session (ADR 0007).
-- They live with the credentials: only keepel_app reaches them, never a private request.
CREATE TABLE auth.personal_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  name text NOT NULL,
  -- SHA-256 of a random secret. The secret itself is shown once and never stored.
  token_hash bytea NOT NULL UNIQUE,
  can_write boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz,
  CONSTRAINT personal_tokens_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  CONSTRAINT personal_tokens_hash_size CHECK (octet_length(token_hash) = 32),
  CONSTRAINT personal_tokens_expiry CHECK (expires_at > created_at AND expires_at <= created_at + interval '366 days')
);
CREATE INDEX personal_tokens_user_idx ON auth.personal_tokens (user_id, created_at);

-- A token is looked up before the account is known, so its policy names the role and not auth.uid().
ALTER TABLE auth.personal_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY personal_tokens_application ON auth.personal_tokens TO keepel_app USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, DELETE, UPDATE (last_used_at) ON auth.personal_tokens TO keepel_app;

-- Whoever knew the old password is out. In the same statement that saves the new one, whichever path it takes.
CREATE FUNCTION auth.revoke_personal_tokens() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  DELETE FROM auth.personal_tokens WHERE user_id = NEW."userId";
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION auth.revoke_personal_tokens() FROM PUBLIC;
CREATE TRIGGER revoke_personal_tokens AFTER INSERT OR UPDATE OF password ON auth."account"
FOR EACH ROW WHEN (NEW.password IS NOT NULL) EXECUTE FUNCTION auth.revoke_personal_tokens();
