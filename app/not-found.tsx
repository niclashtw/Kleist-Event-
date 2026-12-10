import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="py-10">
      <EmptyState
        title="Nicht gefunden"
        description="Die gesuchte Seite oder der Eintrag existiert nicht (mehr)."
        action={
          <Link href="/" className="btn btn-primary">
            Zur Übersicht
          </Link>
        }
      />
    </div>
  );
}
