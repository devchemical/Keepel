import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"

export type McpEra = "legacy" | "modern"

interface ConnectOptions {
  url: string
  token: string
  era?: McpEra
  fetch?: typeof fetch
}

/** The official MCP client, speaking either the 2025 protocol, with its handshake, or the 2026-07-28 one. */
export async function connectMcp({ url, token, era = "modern", fetch }: ConnectOptions) {
  const client = new Client(
    { name: "keepel-tests", version: "1.0.0" },
    { versionNegotiation: { mode: era === "modern" ? { pin: "2026-07-28" } : "legacy" } }
  )
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
      ...(fetch ? { fetch } : {}),
    })
  )
  return client
}

/** Calls a tool and reads its only text block: JSON when it worked, a message when it did not. */
export async function callTool(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args })
  const [block] = result.content as { type: string; text?: string }[]
  const text = block?.text ?? ""
  return { text, isError: result.isError === true, data: result.isError ? null : JSON.parse(text) }
}
