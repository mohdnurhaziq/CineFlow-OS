"use client";

import { buttonVariants } from "@/components/ui/button";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NotebookPen, Lock } from "lucide-react";
import { updateClientNotes } from "@/lib/actions/admin-clients";

const MAX_LENGTH = 5000;

interface ClientNotesCardProps {
  tenantId: string;
  tenantSlug: string;
  clientId: string;
  notes: string;
  /** Clients MANAGE: may change the notes. Without it they are shown read-only. */
  canManage: boolean;
}

/** The studio's private notes about a client. Saved explicitly; never shown to the client. */
export function ClientNotesCard({ tenantId, tenantSlug, clientId, notes, canManage }: ClientNotesCardProps) {
  const router = useRouter();
  const [value, setValue] = useState(notes);
  const [saved, setSaved] = useState(notes);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const dirty = value !== saved;

  function save() {
    setStatus(null);
    startTransition(async () => {
      const result = await updateClientNotes({ tenantId, tenantSlug, clientId, notes: value });
      if (!result.success) {
        setStatus({ kind: "error", text: result.error });
        return;
      }
      setSaved(value);
      setStatus({ kind: "ok", text: "Notes saved." });
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-panel overflow-hidden">
      <h2 className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line text-xs font-mono uppercase tracking-wider text-ink-mid">
        <span className="flex items-center gap-2">
          <NotebookPen className="size-3.5 text-ink-amber-400" aria-hidden="true" />
          Studio notes
        </span>
        <span className="flex items-center gap-1 normal-case tracking-normal text-[11px] text-ink-muted">
          <Lock className="size-3" aria-hidden="true" />
          Only your team sees these
        </span>
      </h2>
      {!canManage ? (
        <p className="p-4 text-sm text-ink-mid whitespace-pre-wrap">{notes.trim() || <span className="text-ink-muted">No notes yet.</span>}</p>
      ) : (
      <div className="p-4 space-y-3">
        <label htmlFor={`notes-${clientId}`} className="sr-only">
          Studio notes about this client
        </label>
        <textarea
          id={`notes-${clientId}`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setStatus(null);
          }}
          maxLength={MAX_LENGTH}
          rows={4}
          placeholder="Preferences, reminders, anything the team should know before the next session…"
          className="w-full px-3 py-2 rounded-lg bg-raised border border-line focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/60 text-sm text-ink placeholder-ink-muted outline-none transition-colors resize-y"
        />
        <div className="flex items-center justify-between gap-3">
          <span
            role="status"
            aria-live="polite"
            className={status?.kind === "error" ? "text-xs text-ink-rose-300" : "text-xs text-ink-emerald-400"}
          >
            {status?.text ?? ""}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-ink-muted tabular-nums">
              {value.length.toLocaleString("en-US")}/{MAX_LENGTH.toLocaleString("en-US")}
            </span>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || isPending}
              className={buttonVariants()}
            >
              {isPending ? "Saving…" : "Save notes"}
            </button>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
