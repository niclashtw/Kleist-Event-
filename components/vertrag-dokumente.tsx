"use client";

import { useActionState } from "react";
import { ExternalLink, FileText, Link2, Paperclip, Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { addExternerVerweis, deleteVertragDokument, uploadNachtragDokument, uploadVertragDokument } from "@/app/vertraege/actions";
import { emptyFormState, type FormState } from "@/lib/forms";

export type DokumentEintrag = {
  id: string;
  dateiname: string;
  externerVerweis: string | null;
  speicherPfad: string | null;
  groesseBytes?: number;
};

function formatGroesse(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VertragDokumente({
  dokumente,
  zurueck,
  vertragId,
  nachtragId,
  darfLoeschen,
}: {
  dokumente: DokumentEintrag[];
  zurueck: string;
  vertragId?: string;
  nachtragId?: string;
  darfLoeschen: boolean;
}) {
  const uploadAction = nachtragId ? uploadNachtragDokument : uploadVertragDokument;
  const [uploadState, uploadFormAction] = useActionState(uploadAction, emptyFormState as FormState);
  const [verweisState, verweisFormAction] = useActionState(addExternerVerweis, emptyFormState as FormState);

  return (
    <div className="flex flex-col gap-4">
      {dokumente.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
          Noch keine Dokumente hinterlegt.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {dokumente.map((dokument) => (
            <li key={dokument.id} className="flex items-center justify-between gap-3 bg-surface px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                {dokument.externerVerweis ? (
                  <Link2 className="h-4 w-4 shrink-0 text-info-ink" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-brand-strong" />
                )}
                <div className="min-w-0">
                  {dokument.externerVerweis ? (
                    <a
                      href={dokument.externerVerweis}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 truncate text-sm font-medium text-info-ink hover:underline"
                    >
                      {dokument.dateiname}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <a
                      href={`/vertraege/dokumente/${dokument.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate text-sm font-medium text-ink hover:text-brand-strong hover:underline"
                    >
                      {dokument.dateiname}
                    </a>
                  )}
                  {formatGroesse(dokument.groesseBytes) ? (
                    <p className="text-xs tabular-nums text-muted">{formatGroesse(dokument.groesseBytes)}</p>
                  ) : null}
                </div>
              </div>
              {darfLoeschen ? (
                <form action={deleteVertragDokument}>
                  <input type="hidden" name="id" value={dokument.id} />
                  <input type="hidden" name="zurueck" value={zurueck} />
                  <button type="submit" className="btn btn-ghost px-2 py-1 text-xs text-danger-ink" aria-label="Dokument löschen">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <form action={uploadFormAction} className="rounded-xl border border-line bg-surface-inset p-4">
          {vertragId ? <input type="hidden" name="vertragId" value={vertragId} /> : null}
          {nachtragId ? <input type="hidden" name="nachtragId" value={nachtragId} /> : null}
          <input type="hidden" name="zurueck" value={zurueck} />
          <label htmlFor={`datei-${vertragId ?? nachtragId}`} className="label flex items-center gap-2">
            <Paperclip className="h-3.5 w-3.5" />
            PDF hochladen (max. 10 MB)
          </label>
          <input
            id={`datei-${vertragId ?? nachtragId}`}
            name="datei"
            type="file"
            accept="application/pdf"
            className="block w-full text-sm text-ink-soft file:mr-3 file:rounded-full file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink-invert hover:file:bg-accent-strong"
          />
          {uploadState.errors.datei ? (
            <p className="mt-2 text-xs font-medium text-danger-ink" role="alert">
              {uploadState.errors.datei}
            </p>
          ) : null}
          <div className="mt-3">
            <SubmitButton pendingLabel="Wird hochgeladen…">Hochladen</SubmitButton>
          </div>
        </form>

        <form action={verweisFormAction} className="flex flex-col gap-3 rounded-xl border border-line bg-surface-inset p-4">
          {vertragId ? <input type="hidden" name="vertragId" value={vertragId} /> : null}
          {nachtragId ? <input type="hidden" name="nachtragId" value={nachtragId} /> : null}
          <input type="hidden" name="zurueck" value={zurueck} />
          <div>
            <label htmlFor={`bezeichnung-${vertragId ?? nachtragId}`} className="label">
              Externer Verweis
            </label>
            <input
              id={`bezeichnung-${vertragId ?? nachtragId}`}
              name="bezeichnung"
              className="input"
              placeholder="Bezeichnung (optional)"
              defaultValue={verweisState.values.bezeichnung ?? ""}
            />
          </div>
          <input
            name="externerVerweis"
            className="input"
            placeholder="https://…"
            defaultValue={verweisState.values.externerVerweis ?? ""}
          />
          {verweisState.errors.externerVerweis ? (
            <p className="text-xs font-medium text-danger-ink" role="alert">
              {verweisState.errors.externerVerweis}
            </p>
          ) : null}
          <div>
            <SubmitButton pendingLabel="Wird gespeichert…">Verweis speichern</SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
