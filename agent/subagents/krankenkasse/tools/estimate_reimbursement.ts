import { defineTool } from "eve/tools";
import { z } from "zod";
import { loadLedgerFromAirtable } from "../../../lib/ledger_adapter";
import { estimateOpenReimbursement } from "../../../lib/ledger";
import { getOrCreateTarifJahr } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Estimate expected HAT6 reimbursement for open invoices in a year (deterministic).",
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  async execute({ year: yearIn }) {
    const year = yearIn ?? new Date().getFullYear();
    const entries = await loadLedgerFromAirtable();
    const tarif = await getOrCreateTarifJahr(year);
    return estimateOpenReimbursement({
      entries,
      year,
      selbstbehaltVerbrauchtEur: tarif.selbstbehaltVerbrauchtEur,
    });
  },
});
