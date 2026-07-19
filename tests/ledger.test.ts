import { describe, expect, it } from "vitest";
import {
  estimateLineReimbursement,
  applySelbstbehalt,
  heilpraktikerRemaining,
} from "../agent/lib/reimbursement";
import {
  estimateOpenReimbursement,
  filterLedger,
  listUnpaidInvoices,
  sumAmounts,
} from "../agent/lib/ledger";
import type { BelegSidecar } from "../agent/lib/beleg_schema";

function beleg(partial: Partial<BelegSidecar> & Pick<BelegSidecar, "type" | "date" | "provider" | "status">): BelegSidecar {
  return {
    gaps: [],
    ...partial,
  };
}

describe("reimbursement math", () => {
  it("applies 100% for hausarzt primary", () => {
    const r = estimateLineReimbursement(
      beleg({
        type: "arzt_rechnung",
        date: "2026-03-01",
        provider: "Dr Test",
        status: "ready",
        amount_eur: 200,
        is_hausarzt_primary: true,
      }),
    );
    expect(r.amount).toBe(200);
  });

  it("applies 75% without hausarzt", () => {
    const r = estimateLineReimbursement(
      beleg({
        type: "arzt_rechnung",
        date: "2026-03-01",
        provider: "Facharzt",
        status: "ready",
        amount_eur: 200,
        is_hausarzt_primary: false,
        specialty: "orthopadie",
      }),
    );
    expect(r.amount).toBe(150);
  });

  it("computes heilpraktiker remaining cap", () => {
    const r = heilpraktikerRemaining({ ytdRechnungsbetragEur: 400 });
    expect(r.remainingInvoiceCapEur).toBe(600);
    expect(r.remainingExpectedErstattungEur).toBe(450);
  });

  it("applies selbstbehalt", () => {
    const r = applySelbstbehalt({
      grossExpected: 300,
      selbstbehaltVerbrauchtEur: 400,
    });
    expect(r.selbstbehaltApplied).toBe(200);
    expect(r.netExpected).toBe(100);
  });
});

describe("ledger aggregates", () => {
  const entries = [
    {
      path: "Bereit/a.yaml",
      data: beleg({
        type: "arzt_rechnung",
        date: "2026-02-01",
        provider: "HA",
        status: "ready",
        amount_eur: 100,
        is_hausarzt_primary: true,
      }),
    },
    {
      path: "Inbox/b.yaml",
      data: beleg({
        type: "heilpraktiker",
        date: "2026-02-10",
        provider: "TCM",
        status: "blocked",
        amount_eur: 80,
        needs_input: "unleserlich",
      }),
    },
  ];

  it("sums hausarzt year", () => {
    const filtered = filterLedger(entries, {
      year: 2026,
      type: "arzt_rechnung",
      isHausarztPrimary: true,
    });
    expect(sumAmounts(filtered)).toEqual({ count: 1, total_eur: 100 });
  });

  it("skips blocked in estimate", () => {
    const est = estimateOpenReimbursement({
      entries,
      selbstbehaltVerbrauchtEur: 0,
      year: 2026,
    });
    expect(est.skipped_blocked).toContain("Inbox/b.yaml");
    expect(est.gross_expected_eur).toBe(100);
  });
});

describe("payment tracking", () => {
  const entries = [
    {
      path: "Inbox/unpaid.yaml",
      data: beleg({
        type: "arzt_rechnung",
        date: "2026-03-01",
        provider: "Ortho",
        status: "inbox",
        amount_eur: 150,
        payment_status: "unpaid",
      }),
    },
    {
      path: "Bereit/paid.yaml",
      data: beleg({
        type: "heilpraktiker",
        date: "2026-03-02",
        provider: "TCM",
        status: "ready",
        amount_eur: 80,
        payment_status: "paid",
        paid_at: "2026-03-03",
        paid_amount_eur: 80,
      }),
    },
    {
      path: "Inbox/ref.yaml",
      data: beleg({
        type: "ueberweisung",
        date: "2026-03-01",
        provider: "HA",
        status: "inbox",
      }),
    },
  ];

  it("filters unpaid invoices", () => {
    const unpaid = listUnpaidInvoices(entries, 2026);
    expect(unpaid.map((e) => e.path)).toEqual(["Inbox/unpaid.yaml"]);
    expect(sumAmounts(unpaid).total_eur).toBe(150);
  });

  it("filters by paymentStatus paid", () => {
    const paid = filterLedger(entries, {
      year: 2026,
      paymentStatus: "paid",
    });
    expect(paid).toHaveLength(1);
    expect(paid[0]?.data.paid_at).toBe("2026-03-03");
  });
});
