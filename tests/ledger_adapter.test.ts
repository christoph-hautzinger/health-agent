import { describe, expect, it } from "vitest";
import { rechnungToLedgerEntry } from "../agent/lib/ledger_adapter";
import type { BelegRecord, Rechnung } from "../agent/lib/domain";

describe("rechnungToLedgerEntry", () => {
  it("maps rechnung + beleg into sidecar-shaped ledger entry", () => {
    const beleg: BelegRecord = {
      id: "bel1",
      type: "arzt_rechnung",
      driveFileId: "file1",
      drivePath: "Belege/2026/a.pdf",
      date: "2026-03-01",
      provider: "Dr X",
      specialty: "kardiologie",
      isHausarztPrimary: false,
      vorgangId: "vorg1",
    };
    const rechnung: Rechnung = {
      id: "rec1",
      belegId: "bel1",
      terminIds: ["t1"],
      amountEur: 120,
      status: "einreichbar",
      paymentStatus: "unpaid",
      type: "arzt_rechnung",
      date: "2026-03-01",
      provider: "Dr X",
      specialty: "kardiologie",
      isHausarztPrimary: false,
    };
    const entry = rechnungToLedgerEntry(rechnung, beleg, {
      ueberweisungen: [
        {
          id: "u1",
          vorgangId: "vorg1",
          belegId: "belU",
          date: "2026-02-01",
          provider: "Hausarzt",
        },
      ],
    });
    expect(entry.rechnungId).toBe("rec1");
    expect(entry.data.status).toBe("ready");
    expect(entry.data.links?.ueberweisung).toBe("u1");
    expect(entry.data.amount_eur).toBe(120);
    expect(entry.data.payment_status).toBe("unpaid");
  });
});
