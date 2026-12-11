import clsx from "clsx";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

interface FieldProps {
  label: ReactNode;
  htmlFor: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: ReactElement<Record<string, unknown>>;
}

/** Label + control + inline error, with aria wiring injected into the control. */
export function Field({ label, htmlFor, error, hint, optional, className, children }: FieldProps) {
  const errorId = `${htmlFor}-error`;
  const hintId = `${htmlFor}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })
    : children;

  return (
    <div className={clsx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {optional && <span className="ml-1.5 text-[9px] normal-case tracking-normal text-ink-700">Optional</span>}
      </label>
      {control}
      {hint && !error && (
        <p id={hintId} className="m-0 text-[11px] leading-snug text-ink-700">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="m-0 text-[12px] leading-snug text-error">
          {error}
        </p>
      )}
    </div>
  );
}
