import { defineTool } from "eve/tools";
import { z } from "zod";
import { listOpenLuecken } from "../../../lib/airtable_repos";

export default defineTool({
  description: "List open Airtable Luecke records.",
  inputSchema: z.object({}),
  async execute() {
    return await listOpenLuecken();
  },
});
