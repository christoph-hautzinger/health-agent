---
description: Answer reimbursement, payment, and ledger questions using query_ledger, mark_paid, and estimate_reimbursement — never invent numbers.
---

Kanonische Fragen:

1. Heilpraktiker noch? → `query_ledger` type heilpraktiker + Cap-Rest
2. Wahrscheinlich erstattet? → `estimate_reimbursement`
3. Hausarztrechnungen dieses Jahr? → `query_ledger` mit isHausarztPrimary
4. Fehlen Dokumente? → `refresh_offen` dann OFFEN zusammenfassen
5. Welche Rechnungen sind noch offen / unbezahlt? → `query_ledger` mit `unpaidOnly: true` (oder `paymentStatus: unpaid`)
6. Ich habe X bezahlt → `mark_paid` auf den passenden Beleg

Sprache: sag **zahlungsoffen/unbezahlt**, nicht „offen“ allein — das verwechselt mit Dokumentenlücken.
