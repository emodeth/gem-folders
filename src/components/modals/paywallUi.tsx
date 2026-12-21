import { Check } from "lucide-react"
import React from "react"

// Tailwind can't add an opacity modifier to a var() colour, so tints are mixed here.
export const primaryTint = (percent: number) =>
  `color-mix(in srgb, var(--color-primary) ${percent}%, transparent)`

/** Check mark in a tinted circle, shared by the paywall and sign-in modals. */
export const CheckDot: React.FC = () => (
  <span
    aria-hidden="true"
    style={{ backgroundColor: primaryTint(16) }}
    className="organizer-flex organizer-h-5 organizer-w-5 organizer-shrink-0 organizer-items-center organizer-justify-center organizer-rounded-full organizer-text-[var(--color-primary)]">
    <Check size={12} strokeWidth={3} />
  </span>
)

/** Renders the brand word "Pro" in the headline in the primary colour. */
export const highlightPro = (text: string) =>
  text.split(/(\bPro\b)/).map((part, index) =>
    part === "Pro" ? (
      <span key={index} className="organizer-text-[var(--color-primary)]">
        {part}
      </span>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    )
  )
