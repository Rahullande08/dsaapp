"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";

export function InfoTooltip({
  term,
  explanation,
}: {
  term: string;
  explanation: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <span className="relative inline-flex items-center gap-1">
      <span className="underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">
        {term}
      </span>
      <button
        type="button"
        aria-label={`Explain ${term}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:text-primary"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full start-0 z-30 mb-2 w-60 rounded-xl border border-border bg-surface p-3 text-xs font-normal text-foreground shadow-lg"
        >
          {explanation}
        </span>
      )}
    </span>
  );
}

