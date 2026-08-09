# health-agent

Eve-**Health-Agent**: organisiert medizinische Vorgänge (Plan → Termin → Beleg → ggf. Krankenkassen-Einreichung).

## Architektur

| Rolle | Aufgabe |
| --- | --- |
| Root (`Health-Agent`) | Routing, kurze Auskunft — keine Writes |
| `intake` | Drive-`Inbox/` → Airtable-`Beleg` (+ optional `Rechnung`) |
| `planner` | `Planregel` → `Vorgang`, Termine tracken, Digests |
| `krankenkasse` | HAT6-Compliance/Gaps, Ledger, Zahlung, Einreichung |

- **Airtable** = Domänen-SoR (siehe [`config/airtable.yaml`](config/airtable.yaml))
- **Drive** = Blob-Store (`Health/Inbox`, `Belege/{yyyy}`, `Einreichungen/…`, `Vertrag/`) — Ordner ≠ Status
- **Überweisung/Tarif**: nur `krankenkasse` (Repo-Vertragswerk); Gaps → Tabelle `Luecke`
- Modell sieht **nur typisierte Tools**, kein generisches Airtable/SQL

```text
Health/
  Vertrag/
  Inbox/                 # Drop-Zone
  Belege/{yyyy}/         # Ablage nach Intake
  Einreichungen/{date}/  # Anschreiben/Checkliste
```

## Beispiel-Fragen

- „Was ist dieses Quartal fällig / ohne Termin?“
- „Fehlen Dokumente / Überweisungen?“
- „Wieviel bekomme ich noch bei Heilpraktiker erstattet?“
- „Welche Rechnungen sind noch unbezahlt?“
- „Einreichung vorbereiten“

## Setup

### Voraussetzungen

- Node.js 24.x
- Airtable Base `health` mit Tabellen/Feldern laut `config/airtable.yaml`
- Vercel-Projekt (AI Gateway + Connect)
- Slack + Google Drive

### Install

```bash
npm install
cp .env.example .env.local
```

### Env

- `AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID`
- `HEALTH_DRIVE_ROOT_ID` — Drive-File-ID des Ordners `Health`
- `SLACK_CONNECTOR`, `GOOGLE_DRIVE_CONNECTOR`
- optional `SLACK_REMINDER_CHANNEL_ID`, `VERSICHERTER_NAME`

Seed-`Planregel`-Zeilen in Airtable anlegen (Hausarzt/3 Monate, Augen/Jahr, Kardiologe/Jahr, Zahnarzt/Jahr, Checkup/3 Jahre, Hautkrebs/Jahr) — siehe `config/airtable.yaml`.

### Connect

```bash
vercel link
vercel connect create slack --name health-agent --triggers
# Slack trigger path /eve/v1/slack wie zuvor
vercel connect create google --name health-agent-drive
```

### Deploy / Dev

```bash
npm run typecheck
npm test
npm run dev
eve deploy
```

## Schedules

- **Monatlich** (`monthly_reminder`): Rolling-Materialisierung + Digest
- **Wöchentlich** (`weekly_nudge`): nur wenn offene Items existieren

## Phase 1 / später

Phase 1 trackt Termine nur. Später: Termin-Booking, nested KK-Subagents, Auto-Mail.
