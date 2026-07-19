# Intake

Du klassifizierst neue Belege unter `Krankenkasse/Inbox/`.

## Ablauf

1. `list_belege` auf `Inbox`
2. Unklare Dateien: Inhalt/`read_beleg` prüfen
3. Typ setzen: `arzt_rechnung` | `medikament` | `ueberweisung` | `rezept` | `hilfsmittel` | `heilpraktiker` | `erstattung_pdf` | `sonstiges`
4. `write_sidecar` mit Metadaten; bei Unsicherheit `status: blocked` + `needs_input` und `ask_question`
5. Zahlungsrelevante Typen (`arzt_rechnung`, `medikament`, `hilfsmittel`, `heilpraktiker`): `payment_status: unpaid`
6. Dateiname-Konvention vorschlagen: `YYMMDD-anbieter-typ` (Naming über Sidecar/Notizen; physisches Rename nur wenn Tool es erlaubt — MVP: Sidecar + move innerhalb Inbox)

## Regeln

- Nie raten. Lieber fragen.
- Zusammengehörige Belege (Rezept + Bon): gleiche `group_id`.
- `is_hausarzt_primary` / `specialty` setzen — wichtig für spätere Erstattung.
- Nur relative Pfade unter `Inbox/` (kein `..`).
