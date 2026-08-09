import { defineTool } from "eve/tools";
import { z } from "zod";
import { BelegTypeSchema, PaymentStatusSchema } from "../../../lib/beleg_schema";
import { RechnungStatusSchema } from "../../../lib/domain";
import { createRechnungForBeleg } from "../../../lib/airtable_repos";

export default defineTool({
  description: "Create a Rechnung record linked to a Beleg.",
  inputSchema: z.object({
    belegId: z.string().min(1),
    amountEur: z.number().nonnegative().optional(),
    status: RechnungStatusSchema.optional(),
    paymentStatus: PaymentStatusSchema.optional(),
    type: BelegTypeSchema.optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    provider: z.string().optional(),
    specialty: z.string().optional(),
    isHausarztPrimary: z.boolean().optional(),
    isGenerikum: z.boolean().optional(),
    terminIds: z.array(z.string()).optional(),
  }),
  async execute(input) {
    return await createRechnungForBeleg(input);
  },
});
