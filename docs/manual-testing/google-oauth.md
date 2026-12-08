# Google OAuth manual verification

Automated tests cover server initiation, PKCE state, cancellation, forged callbacks, stable error mapping, trusted origins, and session confirmation in Keepel's callback. Run them with `bun run test` and `bun run test:e2e`. The real Google consent screen, the code exchange with Google and the provider dashboard still require this check.

## Prerequisites

- In the Google Cloud OAuth client, add `https://keepel.chemicaldev.com/api/auth/callback/google` as an authorized redirect URI (and `http://localhost:3000/api/auth/callback/google` only for development).
- Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BETTER_AUTH_SECRET` and `APP_BASE_URL=https://keepel.chemicaldev.com` in production.
- Start local development with `bun run dev` and a local `DATABASE_URL`.

## Successful sign-in

1. Open `http://localhost:3000/auth/login?redirect=/vehicles` in a signed-out browser.
2. Select **Continuar con Google** and complete the Google screen.
3. Confirm that the requested scopes are exactly `openid`, `email`, and `profile`; Keepel must not request offline access, Drive, Calendar, contacts, or other Google services.
4. Confirm that the browser returns to `/vehicles` and the authenticated UI is visible.
5. Reload `/vehicles` and confirm that the session remains authenticated through the `HttpOnly` `__Secure-keepel.session_token` cookie (`keepel.session_token` over plain HTTP in development).
6. In developer tools, confirm the flow starts with `GET /auth/google`, no redirect points to localhost in production, and no access token, refresh token, or session appears in local storage, a response body, or a URL.
7. Confirm the `keepel.oauth_state` cookie is short-lived, `HttpOnly`, `Secure` in production, and removed after the callback.

## Cancellation

1. Start the flow again in a signed-out browser.
2. Cancel or deny the Google request.
3. Confirm that Keepel opens `/auth/error?error=oauth_cancelled` on the correct application origin.
4. Confirm that the URL and page do not expose Google's error description, authorization code, or any token.
5. Confirm that no anonymous success analytics event is emitted.

## Production callback verification

Request `https://keepel.chemicaldev.com/auth/google` and inspect the redirect to `accounts.google.com`. The encoded `redirect_uri` value must be exactly `https://keepel.chemicaldev.com/api/auth/callback/google`, never `localhost`, an internal container host, or an untrusted origin.
