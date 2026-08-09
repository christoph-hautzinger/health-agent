import { defineTool } from "eve/tools";
import { z } from "zod";
import { refreshComplianceGaps } from "../../../lib/compliance_airtable";

export default defineTool({
  description:
    "Recompute HAT6 compliance gaps (e.g. missing Überweisung) and write Airtable Luecke records. Sole authority for these rules.",
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  async execute({ year }) {
    return await refreshComplianceGaps(year);
  },
});
