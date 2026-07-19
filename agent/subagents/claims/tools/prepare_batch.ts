import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  ensureFolder,
  listBelege,
  loadLedgerFromDirs,
  writeTextFile,
} from "../../../lib/drive_client";
import { resolveKrankenkassePath } from "../../../lib/paths";

export default defineTool({
  description:
    "Create a draft submission batch under Batches/Entwurf/YYYY-MM-DD with anschreiben.md and checkliste.md from Bereit/ belege.",
  inputSchema: z.object({
    batchDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  }),
  async execute({ batchDate }, ctx) {
    const date = batchDate ?? new Date().toISOString().slice(0, 10);
    const batchDir = resolveKrankenkassePath(`Batches/Entwurf/${date}`);
    await ensureFolder(ctx, batchDir);

    const ready = await listBelege(ctx, "Bereit");
    const ledger = await loadLedgerFromDirs(ctx, ["Bereit"]);
    const byName = new Map(
      ledger.map((e) => {
        const base = e.path.split("/").pop()!.replace(/\.ya?ml$/i, "");
        return [base, e.data] as const;
      }),
    );

    const lines: string[] = [];
    let sum = 0;
    for (const f of ready) {
      const base = f.name.replace(/\.[^.]+$/, "");
      const meta = byName.get(base);
      const amount = meta?.amount_eur ?? 0;
      sum += amount;
      lines.push(
        `- ${f.name} | ${meta?.type ?? "?"} | ${meta?.provider ?? "?"} | ${amount} € | status=${meta?.status ?? "?"}`,
      );
    }

    const anschreiben = [
      `# Anschreiben Nürnberger – Entwurf ${date}`,
      ``,
      `Sehr geehrte Damen und Herren,`,
      ``,
      `anbei reiche ich die folgenden Belege zur Erstattung ein.`,
      ``,
      `Versicherter: ${process.env.VERSICHERTER_NAME ?? "[NAME]"}`,
      `Versichertennummer: [AUS SECRETS / MANUELL]`,
      ``,
      `## Belegliste`,
      ...lines,
      ``,
      `**Summe Rechnungsbeträge:** ${Math.round(sum * 100) / 100} €`,
      ``,
      `Mit freundlichen Grüßen`,
      ``,
    ].join("\n");

    const checkliste = [
      `# Checkliste Batch ${date}`,
      ``,
      `- [ ] Alle Sidecars ohne gaps/blocked`,
      `- [ ] Überweisungen für Facharzt vorhanden`,
      `- [ ] Heilpraktiker-Cap geprüft`,
      `- [ ] Anschreiben kontrolliert`,
      `- [ ] Freigabe in Slack`,
      `- [ ] Mail manuell an Nürnberger gesendet`,
      ``,
    ].join("\n");

    await writeTextFile(
      ctx,
      `${batchDir}/anschreiben.md`,
      anschreiben,
      "text/markdown; charset=utf-8",
    );
    await writeTextFile(
      ctx,
      `${batchDir}/checkliste.md`,
      checkliste,
      "text/markdown; charset=utf-8",
    );

    return {
      batchDir,
      file_count: ready.length,
      sum_eur: Math.round(sum * 100) / 100,
      files: ready.map((f) => f.path),
      note: "Dateien liegen noch in Bereit/. finalize_batch verschiebt sie nach Freigabe.",
    };
  },
});
