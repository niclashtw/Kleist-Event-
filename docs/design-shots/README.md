# Design-Screenshots (DESIGN-01)

Vorher-Nachher-Belege zum visuellen Redesign. Die Bilder enthalten ausschliesslich die
fiktiven Beispieldaten aus `prisma/seed.ts` (keine echten Personen- oder Kundendaten).

Aus Gruenden der Repo-Groesse ist bewusst nur eine Auswahl der wichtigsten Seiten enthalten:

- `desktop-1440__dashboard.png` – Uebersicht (Desktop)
- `laptop-1280__dashboard-viewport.png` – Uebersicht, sichtbarer Bereich ohne Scrollen
- `tablet-768__dashboard.png` / `mobile-390__dashboard.png` – Responsive-Uebersicht
- `desktop-1440__veranstaltungen.png` – Veranstaltungsuebersicht
- `desktop-1440__veranstaltung-detail.png` – Detailseite mit Tabs
- `desktop-1440__aufgaben.png` / `desktop-1440__termine.png` – Aufgaben und Termine

`before/` zeigt den Stand vor DESIGN-01, `after/` den freigegebenen Stand danach.
Neu erzeugen laesst sich der Stand mit `node scripts/shots.mjs after` gegen einen laufenden
Dev-Server (`npm run dev`); die Detailseite optional ueber `DETAIL_ID=<id>`.

## F-008 – Vertragsverwaltung (Auswahl)

`f008/` zeigt die neuen Vertragsansichten im DESIGN-01-System (ebenfalls nur fiktive Daten):

- `desktop-1440__vertraege.png` / `laptop-1280__vertraege.png` / `mobile-390__vertraege.png` –
  zentrale Vertragsuebersicht (Desktop, Laptop, Mobil)
- `desktop-1440__vertrag-detail.png` / `laptop-1280__vertrag-detail.png` /
  `mobile-390__vertrag-detail.png` – Vertragsdetailseite

Erzeugen mit `BASE_URL=<url> VERTRAG_ID=<id> node scripts/shots.mjs f008`.
