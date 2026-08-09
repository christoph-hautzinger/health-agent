import { defineTool } from "eve/tools";
import { z } from "zod";
import { linkRechnungToTermine } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Link a Rechnung to one or more Termine (n:n). One invoice may cover multiple appointments.",
  inputSchema: z.object({
    rechnungId: z.string().min(1),
    terminIds: z.array(z.string()).min(1),
  }),
  async execute({ rechnungId, terminIds }) {
    return await linkRechnungToTermine(rechnungId, terminIds);
  },
});
