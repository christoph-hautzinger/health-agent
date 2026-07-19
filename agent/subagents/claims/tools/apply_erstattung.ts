import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  loadLedgerFromDirs,
  readYtd,
  writeSidecar,
  writeYtd,
  moveBeleg,
  ensureFolder,
} from "../../../lib/drive_client";
import { resolveKrankenkassePath } from "../../../lib/paths";

export default defineTool({
  description:
    "Apply a Nürnberger Erstattungs-PDF match: set reimbursed_eur on listed sidecars, update ytd selbstbehalt if provided, optionally move PDF under Batches/Erstattet/.",
  inputSchema: z.object({
    erstattungRelativePath: z
      .string()
      .describe("Relative path to the Erstattungs PDF or its sidecar"),
    matches: z.array(
      z.object({
        belegSidecarPath: z.string(),
        reimbursed_eur: z.number().nonnegative(),
      }),
    ),
    selbstbehalt_verbraucht_eur: z.number().nonnegative().optional(),
    movePdfToErstattet: z.boolean().optional(),
  }),
  async execute(input, ctx) {
    const updated: string[] = [];
    for (const m of input.matches) {
      const path = resolveKrankenkassePath(m.belegSidecarPath);
      const { readSidecar } = await import("../../../lib/drive_client");
      const side = await readSidecar(ctx, path);
      await writeSidecar(ctx, path, {
        ...side.data,
        reimbursed_eur: m.reimbursed_eur,
        status: "reimbursed",
        gaps: side.data.gaps ?? [],
        links: {
          ...(side.data.links ?? {}),
          erstattung: input.erstattungRelativePath,
        },
      });
      updated.push(path);
    }

    const year = new Date().getFullYear();
    const ytd = await readYtd(ctx, year);
    if (input.selbstbehalt_verbraucht_eur !== undefined) {
      ytd.selbstbehalt_verbraucht_eur = input.selbstbehalt_verbraucht_eur;
    }
    const entries = await loadLedgerFromDirs(ctx, [
      "Inbox",
      "Bereit",
      "Batches/Eingereicht",
      "Batches/Erstattet",
    ]);
    const heil = entries
      .filter(
        (e) =>
          e.data.type === "heilpraktiker" &&
          e.data.date.startsWith(String(year)),
      )
      .reduce((s, e) => s + (e.data.amount_eur ?? 0), 0);
    ytd.heilpraktiker_rechnungsbetrag_eur = Math.round(heil * 100) / 100;
    ytd.updated_at = new Date().toISOString();
    await writeYtd(ctx, ytd);

    if (input.movePdfToErstattet) {
      const dest = resolveKrankenkassePath("Batches/Erstattet");
      await ensureFolder(ctx, dest);
      const from = resolveKrankenkassePath(input.erstattungRelativePath);
      // only move if under Inbox/Bereit/Batches
      await moveBeleg(
        ctx,
        from,
        dest,
        ["Inbox", "Bereit", "Batches"],
        ["Batches"],
      );
    }

    return { updated, ytd };
  },
});
