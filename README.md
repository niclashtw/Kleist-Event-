# Kleist Event

Eventmanagement-App für Kleist Event – zentrale Verwaltung von Veranstaltungen, Kunden und (später) Buchungen. Fachliche Grundlage ist `SPEC.md`.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · Prisma 7 · SQLite

## Lokal starten

```bash
npm install
npm run db:migrate   # Datenbank anlegen (Prisma-Migration)
npm run db:seed      # fiktive Beispieldaten einspielen (optional)
npm run dev          # startet die App auf http://localhost:3000
```

Tests:

```bash
npm test             # Vitest, nutzt eine separate Testdatenbank
```

## Projektstruktur

- `app/` – Seiten und Server-Actions (App Router)
- `components/` – UI-Bausteine
- `lib/` – Prisma-Client, Validierung, Helfer
- `prisma/` – Schema, Migrationen, Seed
- `docs/` – Backlog und Entscheidungsprotokoll
