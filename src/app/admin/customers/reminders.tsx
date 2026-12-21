import { ActionForm } from "@/components/action-form";
import type { Source } from "@/lib/customer-directory";
import { localInput, type Reminder } from "@/lib/follow-ups";
import { record } from "./actions";
import { adminDate } from "../booking-navigation";
import { input } from "./shared";
function When({ at }: { at: number }) {
  return (
    <label className="block text-sm">
      Bangladesh date and time
      <input
        required
        name="when"
        type="datetime-local"
        className={input + " mt-1 block w-full px-1"}
        defaultValue={localInput(at)}
      />
    </label>
  );
}
export function Task({
  r,
  source,
  customer,
  now,
}: {
  r: Reminder;
  source: Source;
  customer: string;
  now: number;
}) {
  const at = Date.parse(r.dueAt);
  const { id, revision } = r;
  return (
    <div className="space-y-2 text-sm wrap-anywhere">
      <p className="font-medium">{r.body}</p>
      <p className={at <= now ? "text-orange-800" : "text-muted-foreground"}>
        {at <= now && "Overdue · "}
        {adminDate.format(at)}
      </p>
      <div className="flex flex-wrap items-baseline gap-3">
        <ActionForm
          submit="Complete"
          action={record.bind(null, source, customer, { type: "complete", id, revision })}
        />
        <details className="min-w-0">
          <summary className="cursor-pointer font-medium text-emerald-800">Reschedule</summary>
          <ActionForm
            submit="Save time"
            action={record.bind(null, source, customer, { type: "reschedule", id, revision })}
          >
            <When at={Math.max(at, now + 3600000)} />
          </ActionForm>
        </details>
      </div>
    </div>
  );
}
export function Planner({ source, customer, rows }: { source: Source; customer: string; rows: Reminder[] }) {
  const now = new Date().getTime();
  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">Reminders</h3>
      {rows.map((r) => (
        <Task r={r} key={r.id + "-" + r.revision} source={source} customer={customer} now={now} />
      ))}
      <details key={rows.length}>
        <summary className="cursor-pointer font-semibold text-emerald-800">+ Schedule follow-up</summary>
        <ActionForm action={record.bind(null, source, customer, { type: "schedule" })} submit="Schedule">
          <textarea
            name="topic"
            placeholder="What needs following up?"
            aria-label="Reminder"
            required
            maxLength={300}
            className="mt-3 w-full rounded-lg border p-2"
          />
          <When at={now + 86400000} />
          <p className="text-xs text-muted-foreground">Staff reminder only. No message will be sent.</p>
        </ActionForm>
      </details>
    </section>
  );
}
