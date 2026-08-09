import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  getOrCreateTarifJahr,
  updateTarifJahr,
} from "../../../lib/airtable_repos";

export default defineTool({
  description: "Update TarifJahr aggregates explicitly.",
  inputSchema: z.object({
    year: z.number().int(),
    heilpraktikerYtdEur: z.number().nonnegative().optional(),
    selbstbehaltVerbrauchtEur: z.number().nonnegative().optional(),
  }),
  async execute(input) {
    const t = await getOrCreateTarifJahr(input.year);
    return await updateTarifJahr(t.id, {
      heilpraktikerYtdEur: input.heilpraktikerYtdEur,
      selbstbehaltVerbrauchtEur: input.selbstbehaltVerbrauchtEur,
    });
  },
});
