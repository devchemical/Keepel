/** Reads Better Auth's stable error code without depending on its error class identity. */
export function betterAuthErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("body" in error)) return null
  const body = (error as { body?: unknown }).body
  return typeof body === "object" && body !== null && "code" in body && typeof body.code === "string" ? body.code : null
}
