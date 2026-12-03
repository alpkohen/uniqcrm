"use client";

import { Trash2 } from "lucide-react";

// A quiet delete button that asks before submitting its server action.
export function ConfirmDeleteForm({
  action,
  label,
  confirmMessage,
}: {
  action: () => Promise<void>;
  label: string;
  confirmMessage: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
        {label}
      </button>
    </form>
  );
}
