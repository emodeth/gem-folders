/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{tsx,html}"],
  darkMode: ["class", '[data-theme="dark"]'],
  prefix: "organizer-",
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "Helvetica",
          "Arial",
          "sans-serif"
        ]
      },
      fontSize: {
        sm: ["13px", { lineHeight: "1.25rem" }]
      },
      boxShadow: {
        popover: "var(--shadow-popover)"
      },
      colors: {
        bg: {
          background: "var(--bg-background)",
          popover: "var(--bg-popover)",
          surface: "var(--bg-surface)",
          "surface-hover": "var(--bg-surface-hover)",
          card: "var(--bg-card)",
          input: "var(--bg-input)",
          "input-focus": "var(--bg-input-focus)",
          "button-surface": "var(--bg-button-surface)",
          "switch-off": "var(--bg-switch-off)",
          hover: "var(--bg-hover)",
          "danger-hover": "var(--bg-danger-hover)"
        },
        text: {
          primary: "var(--text-primary)",
          folder: "var(--text-folder)",
          "folder-hover": "var(--text-folder-hover)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
          placeholder: "var(--text-placeholder)"
        },
        border: {
          default: "var(--border-default)",
          subtle: "var(--border-subtle)"
        },
        primary: {
          DEFAULT: "var(--color-primary)",
          hover: "var(--color-primary-hover)"
        },
        danger: "var(--color-danger)",
        tooltip: {
          bg: "var(--tooltip-bg)",
          text: "var(--tooltip-text)"
        }
      }
    }
  }
}
