import React from "react";
import { Toaster, ToastBar } from "react-hot-toast";
import { CheckCircle2, XCircle, Info } from "lucide-react";

const ToastProvider: React.FC = () => {
  return (
    <Toaster
      position="top-center"
      containerStyle={{
        top: 20,
      }}
      toastOptions={{
        duration: 3000,
        style: {
          background: "var(--bg-popover)",
          border: "1px solid var(--border-subtle)",
          color: "var(--text-primary)",
          borderRadius: "10px",
          padding: "8px 12px",
          fontSize: "13px",
          fontFamily: "var(--font-sans)",
          boxShadow: "var(--shadow-popover)",
        },
      }}
    >
      {(t) => (
        <ToastBar
          toast={t}
          style={{
            ...t.style,
            animation: t.visible
              ? "toast-enter 0.3s ease-out"
              : "toast-exit 0.3s ease-in forwards",
          }}
        >
          {({ message }) => (
            <div className="organizer-flex organizer-items-center organizer-gap-2">
              {t.type === "success" && (
                <CheckCircle2
                  size={16}
                  style={{ color: "var(--color-primary)" }}
                  className="organizer-flex-shrink-0"
                />
              )}
              {t.type === "error" && (
                <XCircle
                  size={16}
                  style={{ color: "var(--color-danger)" }}
                  className="organizer-flex-shrink-0"
                />
              )}
              {t.type !== "success" && t.type !== "error" && (
                <Info
                  size={16}
                  style={{ color: "var(--color-primary)" }}
                  className="organizer-flex-shrink-0"
                />
              )}
              <span>{message}</span>
            </div>
          )}
        </ToastBar>
      )}
    </Toaster>
  );
};

export default ToastProvider;
