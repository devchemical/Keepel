import type { CallToolResult } from "@modelcontextprotocol/server"
import type { DataApi } from "@/lib/data/data-api-client"

/** What the tools of one request may use. The account comes from the token, never from the agent. */
export interface ToolContext {
  userId: string
  canWrite: boolean
  api: DataApi
  /** The calendar day of the account. */
  today: string
}

/** A failure that the agent can act on: its message is shown as written. */
export class ToolRefusal extends Error {}

/** Answers with JSON. Any error that is not a `ToolRefusal` stays on the server. */
export async function answer(work: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return { content: [{ type: "text", text: JSON.stringify(await work()) }] }
  } catch (error) {
    const text =
      error instanceof ToolRefusal ? error.message : "Keepel no ha podido responder. Inténtalo de nuevo más tarde."
    return { isError: true, content: [{ type: "text", text }] }
  }
}
