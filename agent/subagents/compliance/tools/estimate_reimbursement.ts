import { defineTool } from "eve/tools";
import { z } from "zod";
import { loadLedgerFromDirs, readYtd } from "../../../lib/drive_client";
import { estimateOpenReimbursement, heilpraktikerOutlook } from "../../../lib/ledger";

export default defineTool({
  description:
    "Estimate likely reimbursement for open/ready belege this year using HAT6 rates and remaining deductible. Returns assumptions explicitly.",
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  async execute({ year }, ctx) {
    const y = year ?? new Date().getFullYear();
    const entries = await loadLedgerFromDirs(ctx, [
      "Inbox",
      "Bereit",
      "Batches/Entwurf",
      "Batches/Eingereicht",
    ]);
    const ytd = await readYtd(ctx, y);
    const estimate = estimateOpenReimbursement({
      entries,
      year: y,
      selbstbehaltVerbrauchtEur: ytd.selbstbehalt_verbraucht_eur,
    });
    return {
      year: y,
      ...estimate,
      heilpraktiker: heilpraktikerOutlook(entries, y),
      disclaimer:
        "Schätzung nach HAT6-Kurzregeln. Keine Garantie; Nürnberger-Bescheid ist maßgeblich.",
    };
  },
});
