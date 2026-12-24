"use client";

import { unstable_rethrow } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useState,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

export type ActionMessage = { error?: string; message?: string };

export function ActionForm({
  action,
  children,
  submit,
  resetOnSuccess,
}: {
  action: (previous: ActionMessage, form: FormData) => Promise<ActionMessage>;
  children?: ReactNode;
  submit: string;
  resetOnSuccess?: boolean;
}) {
  const [version, setVersion] = useState(0);
  const [state, dispatch, pending] = useActionState(async (previous: ActionMessage, form: FormData) => {
    try {
      const next = await action(previous, form);
      if (resetOnSuccess && next.message) setVersion((v) => v + 1);
      return next;
    } catch (error) {
      unstable_rethrow(error);
      return { error: "Unable to save. Please try again." };
    }
  }, {});
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const node = notice.current;
    if (!node) return;
    node.hidden = false;
    const timer = setTimeout(() => {
      node.hidden = true;
    }, 4500);
    return () => clearTimeout(timer);
  }, [state]);
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    startTransition(() => dispatch(values));
  }
  return (
    <form action={dispatch} onSubmit={submitForm} className="space-y-2">
      <fieldset key={version} disabled={pending} className="space-y-2">
        {children}
        <button type="submit" aria-busy={pending} className="rounded-md border px-3 py-2 font-semibold">
          {pending ? "Working…" : submit}
        </button>
      </fieldset>
      {!pending && state.error && (
        <p role="alert" className="text-red-700">
          {state.error}
        </p>
      )}
      {!pending && state.message && (
        <p ref={notice} role="status" className="text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}
