import * as React from "react"

import { cn } from "@/lib/utils"

/** The inline error of a form or confirmation, announced when it appears. */
function FormError({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="alert"
      className={cn(
        "text-on-danger-soft bg-destructive/10 border-destructive/20 rounded-md border p-3 text-sm",
        className
      )}
      {...props}
    />
  )
}

export { FormError }
