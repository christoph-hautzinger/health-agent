import { defineTool } from "eve/tools";
import { z } from "zod";
import { getOrCreateTarifJahr } from "../../../lib/airtable_repos";

export default defineTool({
  description: "Get or create TarifJahr aggregates (Heilpraktiker YTD, Selbstbehalt).",
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  async execute({ year }) {
    return await getOrCreateTarifJahr(year ?? new Date().getFullYear());
  },
});
