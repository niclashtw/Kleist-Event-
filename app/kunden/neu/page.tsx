import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { KundeForm } from "@/components/kunde-form";
import { createKunde } from "@/app/kunden/actions";
import { emptyFormState } from "@/lib/forms";

export const metadata: Metadata = { title: "Neuer Kunde" };

export default function NeuerKundePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Neu"
        title="Kunde anlegen"
        description="Erfassen Sie Kontaktdaten, Präferenzen und Notizen zum Kunden."
        actions={
          <Link href="/kunden" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <KundeForm action={createKunde} initial={emptyFormState} />
      </Card>
    </div>
  );
}
