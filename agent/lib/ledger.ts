import type {
  BelegSidecar,
  BelegStatus,
  BelegType,
  PaymentStatus,
} from "./beleg_schema";
import { PAYMENT_TRACKED_TYPES } from "./beleg_schema";
import {
  applySelbstbehalt,
  estimateLineReimbursement,
  heilpraktikerRemaining,
} from "./reimbursement";

export type LedgerEntry = {
  path: string;
  data: BelegSidecar;
  rechnungId?: string;
  belegId?: string;
  vorgangId?: string;
};

export type LedgerFilter = {
  year?: number;
  type?: BelegType;
  status?: BelegStatus | BelegStatus[];
  paymentStatus?: PaymentStatus;
  isHausarztPrimary?: boolean;
  excludeBlocked?: boolean;
};

export function filterLedger(
  entries: LedgerEntry[],
  filter: LedgerFilter = {},
): LedgerEntry[] {
  return entries.filter(({ data }) => {
    if (filter.year !== undefined) {
      const y = Number(data.date.slice(0, 4));
      if (y !== filter.year) return false;
    }
    if (filter.type && data.type !== filter.type) return false;
    if (filter.status) {
      const allowed = Array.isArray(filter.status)
        ? filter.status
        : [filter.status];
      if (!allowed.includes(data.status)) return false;
    }
    if (filter.paymentStatus !== undefined) {
      if (data.payment_status !== filter.paymentStatus) return false;
    }
    if (filter.isHausarztPrimary !== undefined) {
      const primary =
        data.is_hausarzt_primary === true ||
        (data.specialty !== undefined &&
          ["hausarzt", "allgemeinmedizin", "praktischer_arzt"].includes(
            data.specialty,
          ));
      if (primary !== filter.isHausarztPrimary) return false;
    }
    if (filter.excludeBlocked && data.status === "blocked") return false;
    return true;
  });
}

export function listUnpaidInvoices(
  entries: LedgerEntry[],
  year?: number,
): LedgerEntry[] {
  const tracked = new Set<string>(PAYMENT_TRACKED_TYPES);
  return filterLedger(entries, {
    year,
    paymentStatus: "unpaid",
  }).filter((e) => tracked.has(e.data.type));
}

export function sumAmounts(entries: LedgerEntry[]): {
  count: number;
  total_eur: number;
} {
  let total = 0;
  for (const e of entries) {
    total += e.data.amount_eur ?? 0;
  }
  return { count: entries.length, total_eur: round2(total) };
}

export function sumHeilpraktikerYtd(entries: LedgerEntry[], year: number): number {
  return sumAmounts(
    filterLedger(entries, { year, type: "heilpraktiker" }),
  ).total_eur;
}

export function estimateOpenReimbursement(args: {
  entries: LedgerEntry[];
  selbstbehaltVerbrauchtEur: number;
  year?: number;
}): {
  gross_expected_eur: number;
  net_expected_eur: number;
  selbstbehalt_applied_eur: number;
  rest_selbstbehalt_eur: number;
  line_items: Array<{
    path: string;
    expected_eur: number;
    assumptions: string[];
  }>;
  assumptions: string[];
  skipped_blocked: string[];
} {
  const year = args.year ?? new Date().getFullYear();
  const yearEntries = filterLedger(args.entries, { year });

  const skipped_blocked: string[] = [];
  const line_items: Array<{
    path: string;
    expected_eur: number;
    assumptions: string[];
  }> = [];
  const allAssumptions = new Set<string>();
  let gross = 0;

  for (const e of yearEntries) {
    if (e.data.status === "blocked" || e.data.needs_input) {
      skipped_blocked.push(e.path);
      continue;
    }
    if (
      e.data.status !== "ready" &&
      e.data.status !== "submitted" &&
      e.data.status !== "inbox"
    ) {
      continue;
    }
    if (
      e.data.type === "ueberweisung" ||
      e.data.type === "rezept" ||
      e.data.type === "erstattung_pdf" ||
      e.data.type === "sonstiges"
    ) {
      continue;
    }
    const est = estimateLineReimbursement(e.data);
    gross += est.amount;
    line_items.push({
      path: e.path,
      expected_eur: est.amount,
      assumptions: est.assumptions,
    });
    for (const a of est.assumptions) allAssumptions.add(a);
  }

  const sb = applySelbstbehalt({
    grossExpected: gross,
    selbstbehaltVerbrauchtEur: args.selbstbehaltVerbrauchtEur,
  });
  allAssumptions.add(
    `Selbstbehalt 600 €/Jahr — bereits verbraucht: ${args.selbstbehaltVerbrauchtEur} €`,
  );

  return {
    gross_expected_eur: round2(gross),
    net_expected_eur: sb.netExpected,
    selbstbehalt_applied_eur: sb.selbstbehaltApplied,
    rest_selbstbehalt_eur: sb.restSelbstbehalt,
    line_items,
    assumptions: [...allAssumptions],
    skipped_blocked,
  };
}

export function heilpraktikerOutlook(entries: LedgerEntry[], year: number) {
  const ytd = sumHeilpraktikerYtd(entries, year);
  return {
    year,
    ytd_rechnungsbetrag_eur: ytd,
    ...heilpraktikerRemaining({ ytdRechnungsbetragEur: ytd }),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
