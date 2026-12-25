import { authenticatePersonalToken } from "@/lib/auth/personal-token-server"
import { todayInTimeZone } from "@/lib/data/calendar-day"
import { runDataOperation } from "@/lib/data/server/data-operations"
import { createServerDataApi } from "@/lib/data/server/server-data-api"
import { getDataPool } from "@/lib/db/pool"
import { withUserTransaction } from "@/lib/db/user-transaction"
import { resolveAppOrigin } from "@/lib/http/app-origin"
import { createMcpRequestHandler } from "@/lib/mcp/http-handler"

export const dynamic = "force-dynamic"

const handleMcp = createMcpRequestHandler({
  authenticate: authenticatePersonalToken,
  createApi: (userId) =>
    createServerDataApi((request) => withUserTransaction(getDataPool(), userId, (db) => runDataOperation(db, request))),
  getAppOrigin: resolveAppOrigin,
  // Accounts have no time zone, and an agent has no browser to tell it (ADR 0007).
  getToday: () => todayInTimeZone("Europe/Madrid"),
})

export { handleMcp as DELETE, handleMcp as GET, handleMcp as POST }
