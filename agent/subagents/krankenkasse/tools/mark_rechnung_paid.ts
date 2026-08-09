import { defineTool } from "eve/tools";
import { z } from "zod";
import { markRechnungPaid } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Mark a Rechnung as paid (provider payment). Does not change Einreichung status.",
  inputSchema: z.object({
    rechnungId: z.string().min(1),
    paidAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    paidAmountEur: z.number().nonnegative().optional(),
  }),
  async execute(input) {
    return await markRechnungPaid(input);
  },
});
