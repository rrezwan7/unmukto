"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";

export type ActionMessage = { error?: string; message?: string };

export function ActionForm({ action, children, submit }: {
  action: (previous: ActionMessage, form: FormData) => Promise<ActionMessage>;
  children?: ReactNode;
  submit: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    startTransition(() => dispatch(values));
  }
  return (
    <form action={dispatch} onSubmit={submitForm} className="space-y-2">
      <fieldset disabled={pending} className="space-y-2">
        {children}
        <button type="submit" className="rounded-md border px-3 py-2 font-semibold">{submit}</button>
      </fieldset>
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
