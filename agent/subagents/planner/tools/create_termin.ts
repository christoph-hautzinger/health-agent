import { defineTool } from "eve/tools";
import { z } from "zod";
import { TerminStatusSchema } from "../../../lib/domain";
import { createTermin, setVorgangStatus } from "../../../lib/airtable_repos";

export default defineTool({
  description: "Create a Termin linked to a Vorgang (tracking only, no booking).",
  inputSchema: z.object({
    vorgangId: z.string().min(1),
    status: TerminStatusSchema.optional(),
    datum: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    anbieter: z.string().optional(),
    notes: z.string().optional(),
    setVorgangAktiv: z.boolean().optional().default(true),
  }),
  async execute(input) {
    const termin = await createTermin({
      vorgangId: input.vorgangId,
      status: input.status ?? (input.datum ? "vereinbart" : "offen"),
      datum: input.datum,
      anbieter: input.anbieter,
      notes: input.notes,
    });
    if (input.setVorgangAktiv) {
      await setVorgangStatus(input.vorgangId, "aktiv");
    }
    return termin;
  },
});
