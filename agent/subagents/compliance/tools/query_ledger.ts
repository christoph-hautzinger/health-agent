import { defineTool } from "eve/tools";
import { z } from "zod";
import { loadLedgerFromDirs, readYtd } from "../../../lib/drive_client";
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

export default defineTool({
  description:
    "Query the beleg ledger (YAML sidecars) with filters. Use paymentStatus=unpaid for zahlungsoffene Rechnungen. Deterministic totals.",
  inputSchema: z.object({
    year: z.number().int().optional(),
    type: BelegTypeSchema.optional(),
    status: BelegStatusSchema.optional(),
    paymentStatus: PaymentStatusSchema.optional(),
    isHausarztPrimary: z.boolean().optional(),
    includeHeilpraktikerOutlook: z.boolean().optional(),
    unpaidOnly: z
      .boolean()
      .optional()
      .describe(
        "If true, return only payment-tracked unpaid invoices (same as paymentStatus=unpaid for tracked types)",
      ),
  }),
  async execute(input, ctx) {
    const year = input.year ?? new Date().getFullYear();
    const entries = await loadLedgerFromDirs(ctx, [
      "Inbox",
      "Bereit",
      "Batches/Entwurf",
      "Batches/Eingereicht",
      "Batches/Erstattet",
    ]);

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
    const ytd = await readYtd(ctx, year);
    return {
      year,
      filter: input,
      ...sums,
      items: filtered.map((e) => ({
        path: e.path,
        type: e.data.type,
        date: e.data.date,
        provider: e.data.provider,
        amount_eur: e.data.amount_eur ?? null,
        status: e.data.status,
        payment_status: e.data.payment_status ?? null,
        paid_at: e.data.paid_at ?? null,
        is_hausarzt_primary: e.data.is_hausarzt_primary ?? null,
      })),
      ytd,
      heilpraktiker: input.includeHeilpraktikerOutlook
        ? heilpraktikerOutlook(entries, year)
        : undefined,
    };
  },
});
