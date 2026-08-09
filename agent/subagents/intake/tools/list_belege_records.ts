import { defineTool } from "eve/tools";
import { z } from "zod";
import { listBelegeRecords } from "../../../lib/airtable_repos";

export default defineTool({
  description: "List Airtable Beleg records (domain metadata, not Drive listing).",
  inputSchema: z.object({}),
  async execute() {
    return await listBelegeRecords();
  },
});
