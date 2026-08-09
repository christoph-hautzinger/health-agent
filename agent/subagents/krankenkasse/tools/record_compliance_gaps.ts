import { defineTool } from "eve/tools";
import { z } from "zod";
import { recordComplianceGaps } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Explicitly write compliance gap rows to Airtable Luecke for a Beleg/Rechnung.",
  inputSchema: z.object({
    rechnungId: z.string().optional(),
    belegId: z.string().optional(),
    gaps: z.array(
      z.object({
        gapType: z.string(),
        message: z.string(),
        vorgangId: z.string().optional(),
      }),
    ),
  }),
  async execute(input) {
    return await recordComplianceGaps({
      rechnungId: input.rechnungId,
      belegId: input.belegId,
      gaps: input.gaps.map((g) => ({
        ...g,
        rechnungId: input.rechnungId,
        belegId: input.belegId,
      })),
    });
  },
});
