"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Glyph } from "./Glyph";

export type ToastTone = "success" | "info" | "error";

export type ToastInput = {
  tone: ToastTone;
  text: React.ReactNode;
  /** Lets a test find one particular message. */
  testId?: string;
};

type ToastApi = { show: (toast: ToastInput) => void; dismiss: () => void };

const ToastContext = createContext<ToastApi | null>(null);

/** How long a message stays up. These are full sentences, so not a quick flash. */
const TOAST_MS = 8000;

const TONE: Record<ToastTone, { badge: string; glyph: "checkCircle" | "clock" | "alertCircle" }> = {
  success: { badge: "bg-accent-soft text-accent-ink", glyph: "checkCircle" },
  info: { badge: "bg-pending-soft text-pending", glyph: "clock" },
  error: { badge: "bg-danger-soft text-danger", glyph: "alertCircle" },
};

/**
 * One message at a time, pinned under the header. It lives in the app shell,
 * so it stays up while the page underneath changes (a claim that sends the
 * person on to billing keeps its message on screen). The top edge keeps it
 * clear of the tab bar, the floating button and sticky form buttons.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("care");
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null);

  const dismiss = useCallback(() => setToast(null), []);
  const show = useCallback((next: ToastInput) => setToast({ ...next, id: Date.now() }), []);
  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  const id = toast?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = window.setTimeout(dismiss, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [id, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast
        ? createPortal(
            <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+4.75rem)] z-[60] flex justify-center px-[var(--gutter)]">
              <div
                key={toast.id}
                role={toast.tone === "error" ? "alert" : "status"}
                data-testid={toast.testId ?? "toast"}
                data-tone={toast.tone}
                className="toast-panel pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[18px] border border-[var(--sheet-line)] bg-[var(--sheet)] p-3 pl-4 shadow-[var(--sheet-shadow-md)]"
              >
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${TONE[toast.tone].badge}`}>
                  <Glyph name={TONE[toast.tone].glyph} size={18} strokeWidth={1.8} />
                </span>
                <p className="min-w-0 flex-1 self-center text-small leading-relaxed text-ink">{toast.text}</p>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label={t("common.close")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-bg-alt hover:text-ink"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a ToastProvider above it");
  return api;
}
