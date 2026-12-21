import { cva, type VariantProps } from "class-variance-authority"
import React from "react"

import { cn } from "../../lib/utils"

const buttonVariants = cva(
  "organizer-text-sm organizer-font-medium organizer-transition-colors disabled:organizer-opacity-50 disabled:organizer-cursor-not-allowed",
  {
    variants: {
      variant: {
        default:
          "organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-bg-bg-button-surface organizer-text-text-primary hover:organizer-opacity-90 organizer-cursor-pointer",
        primary:
          "organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-text-white organizer-bg-primary hover:organizer-bg-primary-hover organizer-cursor-pointer",
        surface:
          "organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-bg-bg-button-surface organizer-text-text-primary hover:organizer-opacity-90 organizer-cursor-pointer",
        cancel:
          "organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-text-text-primary hover:organizer-bg-bg-hover organizer-cursor-pointer",
        destructive:
          "organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-text-danger organizer-bg-bg-danger-hover hover:organizer-opacity-80 organizer-cursor-pointer",
        icon: "organizer-rounded-lg organizer-bg-bg-input organizer-text-text-primary hover:organizer-bg-bg-input-focus organizer-flex organizer-items-center organizer-justify-center organizer-cursor-pointer",
        // Borderless round icon button (close buttons, inline actions).
        ghostIcon:
          "organizer-shrink-0 organizer-rounded-full organizer-bg-transparent organizer-text-text-secondary hover:organizer-bg-bg-hover hover:organizer-text-text-primary organizer-flex organizer-items-center organizer-justify-center organizer-cursor-pointer"
      },
      // Only affects the icon variants; text buttons size by padding.
      size: {
        default: "",
        sm: ""
      }
    },
    compoundVariants: [
      { variant: "icon", size: "default", className: "organizer-h-8 organizer-w-8" },
      { variant: "icon", size: "sm", className: "organizer-h-7 organizer-w-7" },
      { variant: "ghostIcon", size: "default", className: "organizer-h-7 organizer-w-7" },
      { variant: "ghostIcon", size: "sm", className: "organizer-h-6 organizer-w-6" }
    ],
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button: React.FC<ButtonProps> = ({
  className,
  variant,
  size,
  children,
  ...props
}) => {
  return (
    <button className={cn(buttonVariants({ variant, size, className }))} {...props}>
      {children}
    </button>
  )
}

export { Button, buttonVariants }
