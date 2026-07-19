---
description: Use when classifying new medical receipts, prescriptions, referrals, or pharmacy slips into Inbox with YAML sidecars.
---

Klassifikationshilfe:

- TCM / Heilpraktiker-Rechnung → `heilpraktiker`
- Apothekenbon + Rezept mit aufgedruckten Preisen → Gruppe (`group_id`), Typen `rezept` / `medikament`
- Facharzt ohne Primärarzt-Kennzeichen → später Überweisung nötig (hier nur flaggen, Compliance prüft)
- Unklar / Beilage → `sonstiges` + `needs_input`

Zahlung (eigene Achse, parallel zur Pipeline):

- Bei `arzt_rechnung`, `medikament`, `hilfsmittel`, `heilpraktiker` immer `payment_status: unpaid` setzen (bis der Nutzer „bezahlt“ meldet).
- Bei `ueberweisung`, `rezept`, `erstattung_pdf` kein `payment_status`-Feld.
