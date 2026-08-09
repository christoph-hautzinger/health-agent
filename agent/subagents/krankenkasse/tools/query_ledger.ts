import { defineTool } from "eve/tools";
import { z } from "zod";
import { loadLedgerFromAirtable } from "../../../lib/ledger_adapter";
import {
  filterLedger,
  heilpraktikerOutlook,
  listUnpaidInvoices,
  sumAmounts,
} from "../../../lib/ledger";
import {
  BelegStatusSchema,
  BelegTypeSchema,
  PaymentStatusSchema,
} from "../../../lib/beleg_schema";
import { getOrCreateTarifJahr } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Query Airtable-backed ledger (Rechnungen). Use paymentStatus=unpaid for zahlungsoffene Rechnungen.",
  inputSchema: z.object({
    year: z.number().int().optional(),
    type: BelegTypeSchema.optional(),
    status: BelegStatusSchema.optional(),
    paymentStatus: PaymentStatusSchema.optional(),
    isHausarztPrimary: z.boolean().optional(),
    includeHeilpraktikerOutlook: z.boolean().optional(),
    unpaidOnly: z.boolean().optional(),
  }),
  async execute(input) {
    const year = input.year ?? new Date().getFullYear();
    const entries = await loadLedgerFromAirtable();

    const filtered = input.unpaidOnly
      ? listUnpaidInvoices(entries, year)
      : filterLedger(entries, {
          year,
          type: input.type,
          status: input.status,
          paymentStatus: input.paymentStatus,
          isHausarztPrimary: input.isHausarztPrimary,
        });

    const sums = sumAmounts(filtered);
    const ytd = await getOrCreateTarifJahr(year);
    return {
      year,
      filter: input,
      ...sums,
      items: filtered.map((e) => ({
        path: e.path,
        rechnungId: e.rechnungId,
        belegId: e.belegId,
        type: e.data.type,
        date: e.data.date,
        provider: e.data.provider,
        amount_eur: e.data.amount_eur ?? null,
        status: e.data.status,
        payment_status: e.data.payment_status ?? null,
        paid_at: e.data.paid_at ?? null,
        is_hausarzt_primary: e.data.is_hausarzt_primary ?? null,
      })),
      tarifJahr: ytd,
      heilpraktiker: input.includeHeilpraktikerOutlook
        ? heilpraktikerOutlook(entries, year)
        : undefined,
    };
  },
});
