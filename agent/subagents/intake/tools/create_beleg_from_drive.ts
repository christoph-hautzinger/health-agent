import { defineTool } from "eve/tools";
import { z } from "zod";
import { BelegTypeSchema, PAYMENT_TRACKED_TYPES } from "../../../lib/beleg_schema";
import {
  createBeleg,
  createRechnungForBeleg,
} from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Create an Airtable Beleg record referencing a Drive file id/path. For payment-tracked types also creates a Rechnung (unpaid).",
  inputSchema: z.object({
    type: BelegTypeSchema,
    driveFileId: z.string().min(1),
    drivePath: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    provider: z.string().min(1),
    specialty: z.string().optional(),
    isHausarztPrimary: z.boolean().optional(),
    vorgangId: z.string().optional(),
    needsInput: z.string().optional(),
    notes: z.string().optional(),
    amountEur: z.number().nonnegative().optional(),
    createRechnung: z
      .boolean()
      .optional()
      .describe("Default true for payment-tracked types"),
  }),
  async execute(input) {
    const beleg = await createBeleg({
      type: input.type,
      driveFileId: input.driveFileId,
      drivePath: input.drivePath,
      date: input.date,
      provider: input.provider,
      specialty: input.specialty,
      isHausarztPrimary: input.isHausarztPrimary,
      vorgangId: input.vorgangId,
      needsInput: input.needsInput,
      notes: input.notes,
    });

    const tracked = (PAYMENT_TRACKED_TYPES as readonly string[]).includes(
      input.type,
    );
    const shouldRechnung = input.createRechnung ?? tracked;
    let rechnung = null;
    if (shouldRechnung && tracked) {
      rechnung = await createRechnungForBeleg({
        belegId: beleg.id,
        amountEur: input.amountEur,
        paymentStatus: "unpaid",
        type: input.type,
        date: input.date,
        provider: input.provider,
        specialty: input.specialty,
        isHausarztPrimary: input.isHausarztPrimary,
        status: "erfasst",
      });
    }

    return { beleg, rechnung };
  },
});
