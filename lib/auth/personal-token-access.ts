/**
 * Personal tokens are only for the accounts named in `KEEPEL_PERSONAL_TOKEN_EMAILS`, separated by commas (ADR 0007).
 * Without it, nobody has them. Taking an account out also stops the tokens it has.
 */
export function isPersonalTokenAccount(
  email: string | null,
  configuredEmails = process.env.KEEPEL_PERSONAL_TOKEN_EMAILS
): boolean {
  if (!email || !configuredEmails) return false
  return configuredEmails
    .split(",")
    .map((configured) => configured.trim().toLowerCase())
    .includes(email.toLowerCase())
}
