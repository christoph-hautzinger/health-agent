import { defineTool } from "eve/tools";
import { z } from "zod";
import { createUeberweisung } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Register an Überweisung record (usually linked to Beleg + Vorgang) after intake classified the file.",
  inputSchema: z.object({
    belegId: z.string().optional(),
    vorgangId: z.string().optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    provider: z.string().optional(),
  }),
  async execute(input) {
    return await createUeberweisung(input);
  },
});
