#!/usr/bin/env python3
"""Create Health-Agent Airtable schema + seed Planregeln / TarifJahr."""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_env() -> dict[str, str]:
    vals: dict[str, str] = {}
    for line in (ROOT / ".env.local").read_text().splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        vals[k.strip()] = v.strip().strip('"').strip("'")
    return vals


def api(method: str, url: str, token: str, body: dict | None = None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read().decode()
            return res.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"error": raw}
        return e.code, parsed


def num(precision: int = 0):
    return {"type": "number", "options": {"precision": precision}}


def checkbox():
    return {
        "type": "checkbox",
        "options": {"color": "greenBright", "icon": "check"},
    }


def text():
    return {"type": "singleLineText"}


def longtext():
    return {"type": "multilineText"}


def date_field():
    return {
        "type": "date",
        "options": {"dateFormat": {"name": "iso", "format": "YYYY-MM-DD"}},
    }


def select(choices: list[str]):
    return {
        "type": "singleSelect",
        "options": {"choices": [{"name": c} for c in choices]},
    }


def link(table_id: str, prefers_single: bool = False):
    # Create accepts only linkedTableId; inverse/single options come from Airtable defaults.
    _ = prefers_single
    return {
        "type": "multipleRecordLinks",
        "options": {"linkedTableId": table_id},
    }


def main() -> int:
    env = load_env()
    token = env.get("AIRTABLE_API_KEY")
    base = env.get("AIRTABLE_BASE_ID")
    if not token or not base:
        print("AIRTABLE_API_KEY / AIRTABLE_BASE_ID fehlen", file=sys.stderr)
        return 1

    meta = f"https://api.airtable.com/v0/meta/bases/{base}/tables"
    status, data = api("GET", meta, token)
    if status != 200:
        print("list tables failed", status, data, file=sys.stderr)
        return 1

    existing = {t["name"]: t for t in data.get("tables", [])}
    print("existing:", ", ".join(existing) or "(none)")

    created: dict[str, str] = {
        name: t["id"] for name, t in existing.items() if name != "Table 1"
    }

    def ensure_table(name: str, fields: list[dict]) -> str:
        if name in existing:
            tid = existing[name]["id"]
            print(f"skip create {name} ({tid})")
            created[name] = tid
            return tid
        if name in created and name in existing:
            return created[name]
        body = {"name": name, "fields": fields}
        st, resp = api("POST", meta, token, body)
        if st not in (200, 201):
            raise RuntimeError(f"create {name} failed {st}: {resp}")
        tid = resp["id"]
        created[name] = tid
        existing[name] = resp
        print(f"created {name} ({tid})")
        return tid

    # 1) Planregel
    ensure_table(
        "Planregel",
        [
            {"name": "Name", **text()},
            {"name": "CadenceMonths", **num(0)},
            {"name": "Fachrichtung", **text()},
            {"name": "Aktiv", **checkbox()},
            {"name": "LeadDays", **num(0)},
            {"name": "HintBrauchtUeberweisung", **checkbox()},
        ],
    )

    # 2) Vorgang
    ensure_table(
        "Vorgang",
        [
            {"name": "Title", **text()},
            {
                "name": "Status",
                **select(
                    [
                        "geplant",
                        "aktiv",
                        "wartend_auf_ueberweisung",
                        "bereit_zur_einreichung",
                        "eingereicht",
                        "abgeschlossen",
                        "abgebrochen",
                    ]
                ),
            },
            {"name": "Planregel", **link(created["Planregel"], True)},
            {"name": "FaelligVon", **date_field()},
            {"name": "FaelligBis", **date_field()},
            {"name": "Jahr", **num(0)},
            {"name": "Notes", **longtext()},
        ],
    )

    # 3) Termin
    ensure_table(
        "Termin",
        [
            {"name": "Name", **text()},  # primary
            {"name": "Vorgang", **link(created["Vorgang"], True)},
            {
                "name": "Status",
                **select(["offen", "vereinbart", "wahrgenommen", "ausgefallen"]),
            },
            {"name": "Datum", **date_field()},
            {"name": "Anbieter", **text()},
            {"name": "Notes", **longtext()},
        ],
    )

    # 4) Beleg
    ensure_table(
        "Beleg",
        [
            {"name": "Name", **text()},
            {
                "name": "Type",
                **select(
                    [
                        "arzt_rechnung",
                        "medikament",
                        "ueberweisung",
                        "rezept",
                        "hilfsmittel",
                        "heilpraktiker",
                        "erstattung_pdf",
                        "sonstiges",
                    ]
                ),
            },
            {"name": "DriveFileId", **text()},
            {"name": "DrivePath", **text()},
            {"name": "Date", **date_field()},
            {"name": "Provider", **text()},
            {"name": "Specialty", **text()},
            {"name": "IsHausarztPrimary", **checkbox()},
            {"name": "Vorgang", **link(created["Vorgang"], True)},
            {"name": "NeedsInput", **longtext()},
            {"name": "Notes", **longtext()},
        ],
    )

    # 5) Rechnung
    ensure_table(
        "Rechnung",
        [
            {"name": "Name", **text()},
            {"name": "Beleg", **link(created["Beleg"], True)},
            {"name": "Termine", **link(created["Termin"], False)},
            {"name": "AmountEur", **num(2)},
            {
                "name": "Status",
                **select(
                    [
                        "erfasst",
                        "zugeordnet",
                        "einreichbar",
                        "eingereicht",
                        "erstattet",
                    ]
                ),
            },
            {"name": "PaymentStatus", **select(["unpaid", "paid"])},
            {"name": "PaidAt", **date_field()},
            {"name": "PaidAmountEur", **num(2)},
            {"name": "ExpectedReimbursementEur", **num(2)},
            {"name": "ReimbursedEur", **num(2)},
            {"name": "IsGenerikum", **checkbox()},
            {"name": "Specialty", **text()},
            {"name": "IsHausarztPrimary", **checkbox()},
            {"name": "Provider", **text()},
            {"name": "Date", **date_field()},
            {
                "name": "Type",
                **select(
                    [
                        "arzt_rechnung",
                        "medikament",
                        "hilfsmittel",
                        "heilpraktiker",
                        "sonstiges",
                    ]
                ),
            },
        ],
    )

    # 6) Ueberweisung
    ensure_table(
        "Ueberweisung",
        [
            {"name": "Name", **text()},
            {"name": "Beleg", **link(created["Beleg"], True)},
            {"name": "Vorgang", **link(created["Vorgang"], True)},
            {"name": "Date", **date_field()},
            {"name": "Provider", **text()},
        ],
    )

    # 7) Luecke
    ensure_table(
        "Luecke",
        [
            {"name": "Name", **text()},
            {"name": "GapType", **text()},
            {"name": "Message", **longtext()},
            {"name": "Status", **select(["open", "resolved"])},
            {"name": "Vorgang", **link(created["Vorgang"], True)},
            {"name": "Beleg", **link(created["Beleg"], True)},
            {"name": "Rechnung", **link(created["Rechnung"], True)},
        ],
    )

    # 8) Einreichung
    ensure_table(
        "Einreichung",
        [
            {"name": "Name", **text()},
            {"name": "BatchDate", **date_field()},
            {
                "name": "Status",
                **select(["entwurf", "freigegeben", "eingereicht", "erstattet"]),
            },
            {"name": "Rechnungen", **link(created["Rechnung"], False)},
            {"name": "AnschreibenDriveFileId", **text()},
            {"name": "ChecklisteDriveFileId", **text()},
            {"name": "FolderDrivePath", **text()},
        ],
    )

    # 9) TarifJahr
    ensure_table(
        "TarifJahr",
        [
            {"name": "Name", **text()},
            {"name": "Year", **num(0)},
            {"name": "HeilpraktikerYtdEur", **num(2)},
            {"name": "SelbstbehaltVerbrauchtEur", **num(2)},
            {"name": "UpdatedAt", **text()},
        ],
    )

    # Seed Planregeln
    records_url = f"https://api.airtable.com/v0/{base}/Planregel"
    st, existing_rules = api("GET", records_url + "?maxRecords=100", token)
    if st != 200:
        print("list Planregel failed", st, existing_rules, file=sys.stderr)
        return 1
    have = {
        (r.get("fields") or {}).get("Name")
        for r in existing_rules.get("records", [])
    }
    seeds = [
        ("Kontrolle Hausarzt", 3, "hausarzt", 21, False),
        ("Augen-Checkup", 12, "augen", 30, True),
        ("Kardiologe-Checkup", 12, "kardiologie", 30, True),
        ("Zahnarzt", 12, "zahnarzt", 30, False),
        ("Allgemeiner Checkup", 36, "hausarzt", 45, False),
        ("Hautkrebs-Screening", 12, "dermatologie", 30, True),
    ]
    for name, cadence, fach, lead, hint in seeds:
        if name in have:
            print(f"seed skip Planregel {name}")
            continue
        fields = {
            "Name": name,
            "CadenceMonths": cadence,
            "Fachrichtung": fach,
            "Aktiv": True,
            "LeadDays": lead,
            "HintBrauchtUeberweisung": hint,
        }
        st, resp = api("POST", records_url, token, {"fields": fields, "typecast": True})
        if st not in (200, 201):
            print("seed Planregel failed", name, st, resp, file=sys.stderr)
            return 1
        print(f"seed Planregel {name}")

    # Seed TarifJahr current year
    year = datetime.now(timezone.utc).year
    tj_url = f"https://api.airtable.com/v0/{base}/TarifJahr"
    st, tj = api("GET", tj_url + "?maxRecords=100", token)
    if st != 200:
        print("list TarifJahr failed", st, tj, file=sys.stderr)
        return 1
    years = {
        (r.get("fields") or {}).get("Year") for r in tj.get("records", [])
    }
    if year not in years:
        st, resp = api(
            "POST",
            tj_url,
            token,
            {
                "fields": {
                    "Name": str(year),
                    "Year": year,
                    "HeilpraktikerYtdEur": 0,
                    "SelbstbehaltVerbrauchtEur": 0,
                    "UpdatedAt": datetime.now(timezone.utc).isoformat(),
                },
                "typecast": True,
            },
        )
        if st not in (200, 201):
            print("seed TarifJahr failed", st, resp, file=sys.stderr)
            return 1
        print(f"seed TarifJahr {year}")
    else:
        print(f"seed skip TarifJahr {year}")

    # Final table list
    st, data = api("GET", meta, token)
    names = [t["name"] for t in data.get("tables", [])]
    print("tables_now:", ", ".join(names))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
