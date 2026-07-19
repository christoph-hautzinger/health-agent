# health-agent

Eve-Agent für die **Nürnberger PKV (Hausarzttarif HAT6)** Einreichungs-Pipeline.

## Was der Agent kann

- Belege in Google Drive unter `Krankenkasse/` verwalten (Intake → Compliance → Claims)
- Vollständigkeit prüfen (z. B. Überweisung vor Facharzt)
- **Zahlungsstatus** tracken (`payment_status: unpaid|paid`) und zahlungsoffene Rechnungen listen
- Auskunftsfragen beantworten (Heilpraktiker-Rest, Erstattungsschätzung, Hausarzt-Summen, fehlende Dokumente, unbezahlt)
- Einreichungspakete vorbereiten — **Versand an die Nürnberger bleibt manuell** nach Slack-Freigabe

## Architektur (Least Privilege)

| Agent | Tools |
| --- | --- |
| Root | nur Subagent-Delegation + Skills (keine Drive-Tools, Built-ins disabled) |
| `intake` | `list_belege`, `read_beleg`, `write_sidecar`, `move_beleg` (nur Inbox) |
| `compliance` | list/read, `move_beleg` (Inbox↔Bereit), `write_offen`, `refresh_offen`, `query_ledger`, `estimate_reimbursement`, `mark_paid` |
| `claims` | list/read, `prepare_batch`, `finalize_batch` (Approval), `apply_erstattung` |

Alle Dateipfade sind **relativ unter `Krankenkasse/`**. `..`, absolute Pfade und nicht allowlistete Roots werden abgelehnt (`agent/lib/paths.ts`).

Drive wird **nicht** als modell-sichtbare OpenAPI-Connection exponiert. Authored Tools holen Tokens via Vercel Connect (`ctx.getToken(connect(...))`).

## Drive-Layout

```text
Krankenkasse/
  Vertrag/
  Inbox/
  Bereit/
  Offen/OFFEN.md
  Offen/ytd.yaml
  Batches/Entwurf|Eingereicht|Erstattet/
  Archiv/
```

Sidecar pro Beleg: `YYMMDD-anbieter-typ.yaml` neben der Datei.

Wichtige Sidecar-Felder zur **Zahlung** (parallel zur Pipeline):

- `payment_status`: `unpaid` \| `paid` (für `arzt_rechnung`, `medikament`, `hilfsmittel`, `heilpraktiker`)
- `paid_at`, `paid_amount_eur` optional nach Markierung

## Beispiel-Fragen

- „Wieviel bekomme ich noch bei Heilpraktiker erstattet?“
- „Wieviel Geld bekomme ich wahrscheinlich erstattet?“
- „Wie hoch waren die Hausarztrechnungen dieses Jahr?“
- „Fehlen Dokumente?“
- „Welche Rechnungen sind noch offen?“ / unbezahlt
- „Ich habe die Rechnung von Dr. X bezahlt“

## Setup

### Voraussetzungen

- Node.js 24.x
- Vercel-Projekt (AI Gateway + Connect)
- Slack-Workspace + Google-Konto

### Install

```bash
npm install
cp .env.example .env.local
```

### Connect

```bash
vercel link
vercel connect create slack --name health-agent --triggers
vercel connect detach <slack-uid> --yes
vercel connect attach <slack-uid> --triggers --trigger-path /eve/v1/slack --yes

# Google Drive connector (UID in GOOGLE_DRIVE_CONNECTOR)
vercel connect create google --name health-agent-drive
vercel connect attach <drive-uid> --yes
```

Setze in Vercel Env / `.env.local`:

- `SLACK_CONNECTOR`
- `GOOGLE_DRIVE_CONNECTOR`
- `KRANKENKASSE_FOLDER_ID` — Drive-File-ID des Ordners `Krankenkasse`
- optional `SLACK_REMINDER_CHANNEL_ID`, `VERSICHERTER_NAME`

Lege den Ordnerbaum in Drive manuell an (siehe Layout). Kopiere `rules/versicherungsschein.md` und `rules/checks.yaml` nach `Vertrag/`. Original-PDF nur in Drive, nicht ins Git.

### Deploy / Dev

```bash
npm run typecheck
npm test
npm run dev          # lokale TUI (Slack nur gegen Deployment)
eve deploy           # Production
```

Lade den Slack-Bot in deinen Channel und @mention ihn.

## Regeln

Kurzfassung in [`rules/versicherungsschein.md`](rules/versicherungsschein.md) und [`rules/checks.yaml`](rules/checks.yaml) (HAT6).
