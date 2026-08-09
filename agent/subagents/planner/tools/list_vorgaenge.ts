import { defineTool } from "eve/tools";
import { z } from "zod";
import { VorgangStatusSchema } from "../../../lib/domain";
import { listVorgaenge } from "../../../lib/airtable_repos";

export default defineTool({
  description: "List Airtable Vorgang records, optionally filtered.",
  inputSchema: z.object({
    status: VorgangStatusSchema.optional(),
    jahr: z.number().int().optional(),
  }),
  async execute(input) {
    return await listVorgaenge(input);
  },
});
