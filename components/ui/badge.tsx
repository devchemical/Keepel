/* eslint-disable typescript/no-explicit-any -- Polymorphic shadcn Slot props require a broad cast at the boundary. */

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-lg px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-colors",
  {
    variants: {
      variant: {
        default: "bg-brand-soft text-on-brand-soft",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-danger-soft text-on-danger-soft",
        outline: "border border-input text-foreground",
        success: "bg-brand-soft text-on-brand-soft",
        warning: "bg-warn-soft text-on-warn-soft",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...(props as any)} />
}

export { Badge, badgeVariants }
