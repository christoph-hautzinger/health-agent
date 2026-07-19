---
description: Answer reimbursement and ledger questions using query_ledger and estimate_reimbursement tools — never invent numbers.
---

Kanonische Fragen:

1. Heilpraktiker noch? → `query_ledger` type heilpraktiker + Cap-Rest
2. Wahrscheinlich erstattet? → `estimate_reimbursement`
3. Hausarztrechnungen dieses Jahr? → `query_ledger` mit isHausarztPrimary
4. Fehlen Dokumente? → `refresh_offen` dann OFFEN zusammenfassen
