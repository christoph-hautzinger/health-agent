import { defineTool } from "eve/tools";
import { z } from "zod";
import { loadLedgerFromDirs, readYtd } from "../../../lib/drive_client";
import {
  filterLedger,
  heilpraktikerOutlook,
  sumAmounts,
} from "../../../lib/ledger";
import { BelegStatusSchema, BelegTypeSchema } from "../../../lib/beleg_schema";

export default defineTool({
  description:
    "Query the beleg ledger (YAML sidecars) with filters. Deterministic totals — use for Hausarzt sums, Heilpraktiker YTD, etc.",
  inputSchema: z.object({
    year: z.number().int().optional(),
    type: BelegTypeSchema.optional(),
    status: BelegStatusSchema.optional(),
    isHausarztPrimary: z.boolean().optional(),
    includeHeilpraktikerOutlook: z.boolean().optional(),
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
    const filtered = filterLedger(entries, {
      year,
      type: input.type,
      status: input.status,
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
        is_hausarzt_primary: e.data.is_hausarzt_primary ?? null,
      })),
      ytd,
      heilpraktiker: input.includeHeilpraktikerOutlook
        ? heilpraktikerOutlook(entries, year)
        : undefined,
    };
  },
});
