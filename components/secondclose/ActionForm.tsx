"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/app/secondclose/actions";

/** A dashboard form: runs a server action, shows what happened, and keeps what was typed if it failed. */
export default function ActionForm({ action, label, pendingLabel = "Working…", confirm, variant = "outline", className = "", children }: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  label: string; pendingLabel?: string; confirm?: string; variant?: "blue" | "outline" | "danger"; className?: string; children?: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, null);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); // React clears the fields after a form action. Dispatching by hand keeps them.
    if (confirm && !window.confirm(confirm)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  }

  const style = variant === "blue" ? "bg-blue-500 text-white border-blue-500 hover:bg-blue-700"
    : variant === "danger" ? "bg-white text-red-700 border-red-700/40 hover:bg-red-500/5" : "bg-white text-blue-500 border-blue-200 hover:bg-blue-50";
  return (
    <form onSubmit={submit} className={className}>
      {children}
      <button type="submit" disabled={pending} className={`min-h-[44px] w-full cursor-pointer rounded-md border px-4 py-2 text-[15px] font-semibold disabled:cursor-wait disabled:opacity-60 ${style}`}>
        {pending ? pendingLabel : label}
      </button>
      <p aria-live="polite" className={`text-[15px] ${state ? "mt-2" : ""} ${state?.ok ? "text-green-500" : "text-red-700"}`}>{state?.message}</p>
    </form>
  );
}
