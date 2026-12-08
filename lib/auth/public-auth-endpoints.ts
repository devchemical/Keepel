export const AUTH_BASE_PATH = "/api/auth"

/** Browser-facing redirects: provider callbacks and email verification links. */
const PUBLIC_GET_ENDPOINTS = [/^\/callback\/google$/, /^\/verify-email$/, /^\/error$/]

export function isPublicAuthEndpoint(method: string, pathname: string): boolean {
  if (method !== "GET" || !pathname.startsWith(`${AUTH_BASE_PATH}/`)) return false
  const endpoint = pathname.slice(AUTH_BASE_PATH.length)
  return PUBLIC_GET_ENDPOINTS.some((pattern) => pattern.test(endpoint))
}
