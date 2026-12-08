import { getCurrentUser } from "@/lib/auth/server"
import { createDataApiHandler } from "@/lib/data/server/data-api-handler"
import { runDataOperation } from "@/lib/data/server/data-operations"
import { getDataPool } from "@/lib/db/pool"
import { withUserTransaction } from "@/lib/db/user-transaction"
import { resolveAppOrigin } from "@/lib/http/app-origin"

export const dynamic = "force-dynamic"

export const POST = createDataApiHandler({
  getCurrentUser,
  run: (userId, request) => withUserTransaction(getDataPool(), userId, (db) => runDataOperation(db, request)),
  getAppOrigin: resolveAppOrigin,
})
