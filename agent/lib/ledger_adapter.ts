import type { BelegSidecar, BelegStatus } from "./beleg_schema";
import type { BelegRecord, Rechnung, UeberweisungRecord } from "./domain";
import type { LedgerEntry } from "./ledger";

function mapRechnungStatus(status: Rechnung["status"]): BelegStatus {
  switch (status) {
    case "einreichbar":
      return "ready";
    case "eingereicht":
      return "submitted";
    case "erstattet":
      return "reimbursed";
    case "zugeordnet":
    case "erfasst":
    default:
      return "inbox";
  }
}

export function rechnungToLedgerEntry(
  rechnung: Rechnung,
  beleg: BelegRecord | undefined,
  opts: {
    ueberweisungen: UeberweisungRecord[];
    openGapMessages?: string[];
  },
): LedgerEntry {
  const type = rechnung.type ?? beleg?.type ?? "sonstiges";
  const date = rechnung.date ?? beleg?.date ?? "1970-01-01";
  const provider =
    rechnung.provider ?? beleg?.provider ?? "unbekannt";
  const vorgangId = beleg?.vorgangId;
  const linkedUeberweisung = opts.ueberweisungen.find(
    (u) =>
      (vorgangId && u.vorgangId === vorgangId) ||
      (beleg && u.belegId === beleg.id),
  );

  const data: BelegSidecar = {
    type,
    date,
    provider,
    amount_eur: rechnung.amountEur,
    specialty: rechnung.specialty ?? beleg?.specialty,
    is_hausarzt_primary:
      rechnung.isHausarztPrimary ?? beleg?.isHausarztPrimary,
    is_generikum: rechnung.isGenerikum,
    group_id: vorgangId,
    status: mapRechnungStatus(rechnung.status),
    payment_status: rechnung.paymentStatus,
    paid_at: rechnung.paidAt,
    paid_amount_eur: rechnung.paidAmountEur,
    needs_input: beleg?.needsInput,
    expected_reimbursement_eur: rechnung.expectedReimbursementEur,
    reimbursed_eur: rechnung.reimbursedEur,
    gaps: opts.openGapMessages ?? [],
    links: linkedUeberweisung
      ? { ueberweisung: linkedUeberweisung.id }
      : undefined,
  };

  return {
    path: beleg?.drivePath ?? `rechnung:${rechnung.id}`,
    data,
    rechnungId: rechnung.id,
    belegId: beleg?.id,
    vorgangId,
  };
}

export async function loadLedgerFromAirtable(): Promise<LedgerEntry[]> {
  const { listBelegeRecords, listRechnungen, listUeberweisungen, listOpenLuecken } =
    await import("./airtable_repos");
  const [rechnungen, belege, ueberweisungen, luecken] = await Promise.all([
    listRechnungen(),
    listBelegeRecords(),
    listUeberweisungen(),
    listOpenLuecken(),
  ]);
  const belegById = new Map(belege.map((b) => [b.id, b]));
  return rechnungen.map((r) => {
    const beleg = belegById.get(r.belegId);
    const openGapMessages = luecken
      .filter((l) => l.rechnungId === r.id || l.belegId === r.belegId)
      .map((l) => l.message);
    return rechnungToLedgerEntry(r, beleg, {
      ueberweisungen,
      openGapMessages,
    });
  });
}
