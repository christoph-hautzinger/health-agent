import { defineTool } from "eve/tools";
import { z } from "zod";
import { VorgangStatusSchema } from "../../../lib/domain";
import { setVorgangStatus } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Set Vorgang status. Do not invent Überweisung requirements — use wartend_auf_ueberweisung only after krankenkasse recorded that gap.",
  inputSchema: z.object({
    vorgangId: z.string().min(1),
    status: VorgangStatusSchema,
  }),
  async execute({ vorgangId, status }) {
    return await setVorgangStatus(vorgangId, status);
  },
});
