import { defineTool } from "eve/tools";
import { z } from "zod";
import { TerminStatusSchema } from "../../../lib/domain";
import { setTerminStatus } from "../../../lib/airtable_repos";

export default defineTool({
  description: "Update Termin status and optional datum/anbieter/notes.",
  inputSchema: z.object({
    terminId: z.string().min(1),
    status: TerminStatusSchema,
    datum: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    anbieter: z.string().optional(),
    notes: z.string().optional(),
  }),
  async execute(input) {
    return await setTerminStatus(input.terminId, input.status, {
      datum: input.datum,
      anbieter: input.anbieter,
      notes: input.notes,
    });
  },
});
