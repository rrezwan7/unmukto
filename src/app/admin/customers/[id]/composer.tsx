"use client";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { draftText, templates, type Kind, type DraftTrip } from "@/lib/follow-ups";
import type { Source } from "@/lib/customer-directory";
import { record } from "../actions";
import { input, primary } from "../shared";

export function Composer({
  trips,
  source,
  customer,
  initial,
  kind,
}: {
  trips: DraftTrip[];
  source: Source;
  customer: string;
  initial: number | null;
  kind: string;
}) {
  const [id, setId] = useState(initial ?? trips[0].id);
  const [choice, setChoice] = useState(kind);
  const [en, setEn] = useState(false);
  const [edited, edit] = useState<string | null>(null);
  const trip = trips.find((t) => t.id === id);
  if (!trip)
    return (
      <p id="message" className="text-sm text-orange-800">
        This booking is no longer available for messaging. Return to Follow-ups to check its status.
      </p>
    );
  const options = (Object.keys(templates) as Kind[]).filter(
    (k) =>
      k === "custom" ||
      (!!trip.id &&
        (k !== "balance" || trip.due) &&
        (k !== "pickup" || trip.pickup || trip.time || trip.map)),
  );
  const current = options.find((k) => k === choice) ?? (choice ? "custom" : options[0]);
  const message = edited ?? draftText(trip, current, en);
  const canOpen = source === "real" && trip.phone && message.trim();
  return (
    <details id="message" open={initial !== null} className="scroll-mt-5 border-t pt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-emerald-800">Draft WhatsApp message</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <select
          aria-label="Message booking"
          className={input + " w-full"}
          value={trip.id}
          onChange={(e) => {
            setId(+e.target.value);
            setChoice("");
            edit(null);
          }}
        >
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id ? t.ref + " · " + t.title : "General message"}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            className={input + " flex-1"}
            aria-label="Message type"
            value={current}
            onChange={(e) => {
              setChoice(e.target.value);
              edit(null);
            }}
          >
            {options.map((k) => (
              <option key={k} value={k}>
                {templates[k]}
              </option>
            ))}
          </select>
          <select
            className={input}
            aria-label="Language"
            value={en ? "en" : "bn"}
            onChange={(e) => {
              setEn(e.target.value === "en");
              edit(null);
            }}
          >
            <option value="bn">বাংলা</option>
            <option value="en">English</option>
          </select>
        </div>
        <textarea
          className="w-full rounded-lg border p-3 sm:col-span-2"
          rows={6}
          aria-label="Message draft"
          value={message}
          maxLength={2000}
          placeholder="Write your message"
          onChange={(e) => edit(e.target.value)}
        />
        <div className="space-y-2">
          {canOpen ? (
            <a
              className={primary}
              href={"https://wa.me/" + trip.phone + "?text=" + encodeURIComponent(message.trim())}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open WhatsApp · +{trip.phone}
            </a>
          ) : (
            <p>
              {source === "demo"
                ? "Demo preview · WhatsApp is disabled."
                : !trip.phone
                  ? "No valid mobile number."
                  : "Write a message first."}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Review and send manually. Only the message type and language are logged.
          </p>
        </div>
        {message.trim() && (
          <ActionForm
            key={trip.id + current + en + message}
            submit="Mark as sent"
            action={record.bind(null, source, customer, { type: "sent" })}
          >
            <input type="hidden" name="booking" value={trip.id} />
            <input type="hidden" name="kind" value={current} />
            <input type="hidden" name="lang" value={en ? "en" : "bn"} />
            <label className="flex items-center gap-2">
              <input type="checkbox" required name="confirmed" />
              {source === "demo" ? "Simulate a sent message" : "I sent this message manually"}
            </label>
          </ActionForm>
        )}
      </div>
    </details>
  );
}
