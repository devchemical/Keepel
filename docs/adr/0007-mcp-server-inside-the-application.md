# Serve agents through an MCP route inside the application

Keepel lets an AI agent read and write the data of an account through an MCP server at `/api/mcp`, a route of the Next.js application. It speaks Streamable HTTP without sessions, one MCP server per request. Each request carries a personal token in `Authorization: Bearer`. The route resolves the token to a verified account and runs the same data operations as `/api/data`, inside `withUserTransaction`.

This first version is for the owner's own account: `KEEPEL_PERSONAL_TOKEN_EMAILS` names the accounts that may have tokens, and without it nobody does. OAuth waits until other people need to connect.

## Considered Options

- **A Rust service in front of `/api/data`**: a prototype worked and used little memory. It adds a deployment, and copies the maintenance types and the urgency rule into another language. The token work is the same either way.
- **A Rust service on Postgres**: it duplicates the SQL and opens a second way into private data, against ADR 0005.
- **A local stdio server**: it must be installed on every computer and cannot serve a phone.
- **OAuth now**: Better Auth supports it, but it adds tables, a consent page and public endpoints that ADR 0005 keeps closed.

## Consequences

- Personal tokens are stored hashed, expire and can be revoked. A token only reads unless it was created with write permission, and one that only reads is not even offered the tools that write. It never creates a browser session, and `/api/data` still accepts only the session cookie. Saving a password also revokes the tokens of the account; a trigger does it in the same statement, so no path can forget it.
- Tokens live in `auth.personal_tokens`, not in the API key plugin of Better Auth: its table has no foreign key to the account, so deleting an account would leave its keys behind.
- Each token has a request limit. When the limit or the database cannot answer, the request is refused.
- The first tools list vehicles, search maintenance, show forecasts with their urgency, record maintenance, schedule a forecast and set the mileage of a vehicle. No tool deletes a vehicle, because its whole history goes with it. Editing waits for a check that the record has not changed since it was read. The mileage does not need it: it has a database function that changes that field alone, where `vehicle.update` replaces the whole vehicle, and its receipt keeps the earlier value.
- Every write answers with its operation id and what was saved. When the outcome is unknown, the agent repeats the call with that id and the receipt prevents a duplicate. The day is part of the identity of a maintenance operation, so a repeated call after midnight is rejected; the tool then reads the receipt of the first one instead of saying that nothing was saved.
- An answer can also be lost on its way, and then the agent has no operation id. It is told to look for the record before it repeats the call.
- Accounts have no time zone and an agent has no browser that tells the day, so the server uses the day in `Europe/Madrid`. This must change before people elsewhere get tokens.
- Tools reuse the domain code of the application: command schemas, maintenance types and urgency. The MCP SDK needs Zod 4.2 or later and Keepel uses Zod 3, so the tool inputs are declared with an aliased Zod 4 and then parsed by the existing schemas.
- What a tool returns reaches the model provider. Tools omit the licence plate, the VIN and the account id. The privacy page must cover this before other people get tokens.
- Unlike a bank feed, the free text in Keepel is written by the account's owner, so the data is an unlikely source of injected instructions. Other sources in the same conversation can still carry them, so write tools declare that they write and clients can ask for confirmation.
