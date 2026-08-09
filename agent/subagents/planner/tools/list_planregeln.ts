import { defineTool } from "eve/tools";
import { z } from "zod";
import { listPlanregeln } from "../../../lib/airtable_repos";

export default defineTool({
  description: "List Planregel records from Airtable (read-only).",
  inputSchema: z.object({
    aktivOnly: z.boolean().optional().default(true),
  }),
  async execute({ aktivOnly }) {
    return await listPlanregeln(aktivOnly);
  },
});
