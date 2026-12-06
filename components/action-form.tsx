"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type FormState = { error?: string };

function SubmitButton({ label, danger, extra }: { label: string; danger?: boolean; extra?: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <div className="form-footer">
      {extra}
      <button className={"button " + (danger ? "danger" : "primary")} type="submit" disabled={pending}>
        {pending && (
          <svg className="spinner" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2" strokeDasharray="28" strokeDashoffset="10" />
          </svg>
        )}
        {pending ? "Memproses…" : label}
      </button>
    </div>
  );
}

export function ActionForm({
  action,
  children,
  label,
  danger,
  extra,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
  label: string;
  danger?: boolean;
  // Tombol tambahan di samping tombol utama, mis. "Simpan draf" (name="intent").
  extra?: ReactNode;
}) {
  const [state, dispatch] = useActionState(action, {});
  return (
    <form action={dispatch} className="stack-form">
      <div aria-live="polite">
        {state.error && <p className="form-alert" role="alert">{state.error}</p>}
      </div>
      {children}
      <SubmitButton label={label} danger={danger} extra={extra} />
    </form>
  );
}
