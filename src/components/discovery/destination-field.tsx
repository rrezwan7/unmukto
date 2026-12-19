"use client";

import { MapPin, X } from "lucide-react";
import { useState } from "react";

export function DestinationField({
  destinations,
  query,
  en,
}: {
  destinations: string[];
  query: string;
  en: boolean;
}) {
  const [typing, setTyping] = useState(!!query && !destinations.includes(query));
  const [selected, setSelected] = useState(query);
  const anywhere = en ? "Anywhere" : "সব গন্তব্য";

  return (
    <div className="field">
      <MapPin />
      <label>
        <small>{en ? "Destination" : "কোথায় যাবেন?"}</small>
        {typing ? (
          <input
            name="q"
            type="text"
            autoFocus={!selected}
            maxLength={100}
            placeholder={anywhere}
            defaultValue={selected}
          />
        ) : (
          <select
            name="q"
            value={selected}
            onChange={(event) => {
              const select = event.currentTarget;
              if (select.selectedOptions[0].hasAttribute("data-search")) {
                setSelected("");
                setTyping(true);
              } else {
                setSelected(select.value);
              }
            }}
          >
            <option value="">{anywhere}</option>
            {destinations.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option data-search>{en ? "Search by text…" : "লিখে খুঁজুন…"}</option>
          </select>
        )}
      </label>
      {typing && (
        <button
          type="button"
          aria-label={en ? "Return to destination list" : "গন্তব্যের তালিকায় ফিরুন"}
          onClick={() => {
            setSelected("");
            setTyping(false);
          }}
        >
          <X />
        </button>
      )}
    </div>
  );
}
