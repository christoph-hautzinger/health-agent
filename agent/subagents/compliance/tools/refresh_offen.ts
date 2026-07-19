import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  loadLedgerFromDirs,
  readYtd,
  writeOffenMd,
  writeYtd,
  writeSidecar,
} from "../../../lib/drive_client";
import { computeGaps, renderOffenMarkdown, withUpdatedGaps } from "../../../lib/compliance";
import { sumHeilpraktikerYtd } from "../../../lib/ledger";

export default defineTool({
  description:
    "Recompute gaps from all sidecars, update Offen/OFFEN.md and ytd.yaml, and refresh gap fields on sidecars.",
  inputSchema: z.object({
    year: z.number().int().optional(),
  }),
  async execute({ year }, ctx) {
    const y = year ?? new Date().getFullYear();
    const entries = await loadLedgerFromDirs(ctx, [
      "Inbox",
      "Bereit",
      "Batches/Entwurf",
      "Batches/Eingereicht",
      "Batches/Erstattet",
    ]);
    const gaps = computeGaps(entries, y);
    const md = renderOffenMarkdown(gaps);
    await writeOffenMd(ctx, md);

    const heil = sumHeilpraktikerYtd(entries, y);
    const prev = await readYtd(ctx, y);
    await writeYtd(ctx, {
      year: y,
      heilpraktiker_rechnungsbetrag_eur: heil,
      selbstbehalt_verbraucht_eur: prev.selbstbehalt_verbraucht_eur,
      updated_at: new Date().toISOString(),
    });

    for (const g of gaps) {
      const entry = entries.find((e) => e.path === g.path);
      if (!entry) continue;
      const updated = withUpdatedGaps(entry.data, g.gaps);
      try {
        // g.path is already the sidecar YAML path
        await writeSidecar(ctx, g.path, updated);
      } catch {
        // best-effort sidecar update
      }
    }

    return {
      gap_count: gaps.length,
      gaps,
      offen_path: "Offen/OFFEN.md",
      heilpraktiker_ytd_eur: heil,
    };
  },
});
