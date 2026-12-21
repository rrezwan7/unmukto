"use client";
import { useState } from "react";
import { Copy } from "lucide-react";
export function CopyContact({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy details");
  return (
    <button
      className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setLabel("Copied");
        } catch {
          setLabel("Select the details above to copy");
        }
      }}
    >
      <Copy size={15} />
      {label}
    </button>
  );
}
