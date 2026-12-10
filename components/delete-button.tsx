"use client";

import { Trash2 } from "lucide-react";

export function DeleteButton({
  action,
  id,
  message,
  label = "Löschen",
  extraFelder,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  message: string;
  label?: string;
  extraFelder?: Record<string, string>;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {extraFelder
        ? Object.entries(extraFelder).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))
        : null}
      <button
        type="submit"
        className="btn btn-danger"
        onClick={(event) => {
          if (!window.confirm(message)) {
            event.preventDefault();
          }
        }}
      >
        <Trash2 className="h-4 w-4" />
        {label}
      </button>
    </form>
  );
}
