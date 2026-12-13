"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ToastInput = { message: string; actionLabel?: string; onAction?: () => void; tone?: "error" };
type ToastState = ToastInput & { id: number; closing?: boolean };

const Ctx = createContext<(toast: ToastInput) => void>(() => {});
export const useToast = () => useContext(Ctx);

const LIFETIME = 8000;
const EXIT = 220; // enter runs 280ms; exits are 20% shorter

/** One toast at a time, bottom left above the save bar. A new toast replaces the old one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef(0);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast((t) => (t ? { ...t, closing: true } : t));
    timer.current = window.setTimeout(() => setToast(null), EXIT);
  }, []);

  const show = useCallback(
    (input: ToastInput) => {
      window.clearTimeout(timer.current);
      setToast({ ...input, id: new Date().getTime() });
      timer.current = window.setTimeout(close, LIFETIME);
    },
    [close],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Ctx value={show}>
      {children}
      <div className="adm-toast-region" role="status" aria-live="polite">
        {toast && (
          <div key={toast.id} className="adm-toast" data-closing={toast.closing || undefined} data-tone={toast.tone}>
            <span>{toast.message}</span>
            {toast.onAction && (
              <button
                type="button"
                className="adm-toast-action"
                onClick={() => {
                  toast.onAction?.();
                  close();
                }}
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </Ctx>
  );
}
