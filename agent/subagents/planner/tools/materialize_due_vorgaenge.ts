import { defineTool } from "eve/tools";
import { z } from "zod";
import { materializeDueVorgaenge } from "../../../lib/materialize";

export default defineTool({
  description:
    "Create missing Vorgang records for active Planregeln in a rolling ~12 month window.",
  inputSchema: z.object({
    monthsAhead: z.number().int().positive().max(36).optional(),
  }),
  async execute({ monthsAhead }) {
    const result = await materializeDueVorgaenge({ monthsAhead });
    return {
      ...result,
      created: result.created.map((v) => ({
        id: v.id,
        title: v.title,
        faelligVon: v.faelligVon,
        faelligBis: v.faelligBis,
      })),
    };
  },
});
