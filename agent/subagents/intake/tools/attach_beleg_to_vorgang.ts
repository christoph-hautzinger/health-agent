import { defineTool } from "eve/tools";
import { z } from "zod";
import { attachBelegToVorgang } from "../../../lib/airtable_repos";

export default defineTool({
  description: "Link an existing Airtable Beleg to a Vorgang.",
  inputSchema: z.object({
    belegId: z.string().min(1),
    vorgangId: z.string().min(1),
  }),
  async execute({ belegId, vorgangId }) {
    return await attachBelegToVorgang(belegId, vorgangId);
  },
});
