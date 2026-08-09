#!/usr/bin/env python3
"""Bootstrap Health/ Drive folders under HEALTH_DRIVE_ROOT_ID.

Auth (first match wins):
1. GOOGLE_ACCESS_TOKEN env / .env.local
2. GOOGLE_OAUTH_ACCESS_TOKEN
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DRIVE = "https://www.googleapis.com/drive/v3"


def load_env() -> dict[str, str]:
    vals: dict[str, str] = {}
    path = ROOT / ".env.local"
    if path.exists():
        for line in path.read_text().splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            vals[k.strip()] = v.strip().strip('"').strip("'")
    for k, v in os.environ.items():
        if k not in vals and v:
            vals[k] = v
    return vals


def api(token: str, method: str, path: str, body: dict | None = None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(
        f"{DRIVE}{path}",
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
        return e.code, {"error": e.read().decode()}


def list_children(token: str, parent_id: str) -> list[dict]:
    q = urllib.parse.quote(f"'{parent_id}' in parents and trashed = false")
    st, data = api(
        token,
        "GET",
        f"/files?q={q}&fields=files(id,name,mimeType)&pageSize=1000",
    )
    if st != 200:
        raise RuntimeError(f"list children failed {st}: {data}")
    return data.get("files") or []


def ensure_folder(token: str, parent_id: str, name: str) -> str:
    for f in list_children(token, parent_id):
        if (
            f.get("name") == name
            and f.get("mimeType") == "application/vnd.google-apps.folder"
        ):
            print(f"skip {name} ({f['id']})")
            return f["id"]
    st, data = api(
        token,
        "POST",
        "/files?fields=id,name",
        {
            "name": name,
            "mimeType": "application/vnd.google-apps.folder",
            "parents": [parent_id],
        },
    )
    if st not in (200, 201):
        raise RuntimeError(f"create {name} failed {st}: {data}")
    print(f"created {name} ({data['id']})")
    return data["id"]


def main() -> int:
    env = load_env()
    token = (
        env.get("GOOGLE_ACCESS_TOKEN")
        or env.get("GOOGLE_OAUTH_ACCESS_TOKEN")
        or ""
    )
    root = env.get("HEALTH_DRIVE_ROOT_ID") or ""
    if not root:
        print("HEALTH_DRIVE_ROOT_ID fehlt", file=sys.stderr)
        return 1
    if not token:
        print(
            "Kein GOOGLE_ACCESS_TOKEN in Env/.env.local.\n"
            "Connect-Token braucht Vercel-OIDC (Deployment).\n"
            "Option A: temporär Access-Token setzen und Script erneut laufen lassen.\n"
            "Option B: Agent-Tool bootstrap nach Deploy/Slack-Auth nutzen.",
            file=sys.stderr,
        )
        return 2

    # Verify root
    st, meta = api(token, "GET", f"/files/{root}?fields=id,name,mimeType")
    if st != 200:
        print("root lookup failed", st, meta, file=sys.stderr)
        return 1
    print("root", meta.get("name"), meta.get("id"))

    year = str(__import__("datetime").datetime.utcnow().year)
    vertrag = ensure_folder(token, root, "Vertrag")
    inbox = ensure_folder(token, root, "Inbox")
    belege = ensure_folder(token, root, "Belege")
    belege_year = ensure_folder(token, belege, year)
    einr = ensure_folder(token, root, "Einreichungen")
    print(
        "done",
        {
            "Vertrag": vertrag,
            "Inbox": inbox,
            "Belege": belege,
            f"Belege/{year}": belege_year,
            "Einreichungen": einr,
        },
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
