import { defineTool } from "eve/tools";
import { z } from "zod";
import { readSidecar, writeSidecar } from "../../../lib/drive_client";
import {
  PAYMENT_TRACKED_TYPES,
} from "../../../lib/beleg_schema";
import { resolveKrankenkassePath, assertUnderRoots } from "../../../lib/paths";

const tracked = new Set<string>(PAYMENT_TRACKED_TYPES);

export default defineTool({
  description:
    "Mark a provider invoice as paid (payment_status=paid). Use when the user says they paid a bill. Does not change pipeline status.",
  inputSchema: z.object({
    belegRelativePath: z
      .string()
      .describe("Relative path to beleg or its YAML sidecar under Krankenkasse/"),
    paid_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Payment date YYYY-MM-DD; defaults to today"),
    paid_amount_eur: z
      .number()
      .nonnegative()
      .optional()
      .describe("Amount paid; defaults to amount_eur on the sidecar"),
  }),
  async execute({ belegRelativePath, paid_at, paid_amount_eur }, ctx) {
    const resolved = resolveKrankenkassePath(belegRelativePath);
    assertUnderRoots(resolved, [
      "Inbox",
      "Bereit",
      "Batches",
      "Archiv",
    ]);

    const side = await readSidecar(ctx, resolved);
    if (!tracked.has(side.data.type)) {
      throw new Error(
        `Belegtyp ${side.data.type} hat kein Zahlungs-Tracking (nur ${[...PAYMENT_TRACKED_TYPES].join(", ")}).`,
      );
    }

    const paidAt = paid_at ?? new Date().toISOString().slice(0, 10);
    const paidAmount =
      paid_amount_eur ?? side.data.amount_eur ?? undefined;

    const updated = {
      ...side.data,
      gaps: side.data.gaps ?? [],
      payment_status: "paid" as const,
      paid_at: paidAt,
      ...(paidAmount !== undefined ? { paid_amount_eur: paidAmount } : {}),
    };

    const written = await writeSidecar(ctx, resolved, updated);
    return {
      path: written.path,
      payment_status: "paid",
      paid_at: paidAt,
      paid_amount_eur: paidAmount ?? null,
      pipeline_status: side.data.status,
    };
  },
});
