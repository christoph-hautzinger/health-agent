import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  createEinreichung,
  listRechnungen,
} from "../../../lib/airtable_repos";
import { ensureFolder, writeTextFile } from "../../../lib/drive_client";

export default defineTool({
  description:
    "Prepare an Einreichung draft: Airtable record + Drive anschreiben/checkliste under Einreichungen/{date}/. Does not finalize or send email.",
  inputSchema: z.object({
    batchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    rechnungIds: z
      .array(z.string())
      .optional()
      .describe("Defaults to all Rechnungen with status einreichbar"),
    versicherterName: z.string().optional(),
  }),
  async execute({ batchDate, rechnungIds, versicherterName }, ctx) {
    const all = await listRechnungen();
    const selected = rechnungIds?.length
      ? all.filter((r) => rechnungIds.includes(r.id))
      : all.filter((r) => r.status === "einreichbar");

    if (selected.length === 0) {
      return {
        error: "Keine einreichbaren Rechnungen gefunden.",
        hint: "Zuerst refresh_compliance_gaps / Status einreichbar setzen.",
      };
    }

    const folder = `Einreichungen/${batchDate}`;
    await ensureFolder(ctx, folder);

    const name =
      versicherterName ??
      process.env.VERSICHERTER_NAME ??
      "Versicherter";
    const total = selected.reduce((s, r) => s + (r.amountEur ?? 0), 0);
    const lines = selected.map(
      (r) =>
        `- ${r.date ?? "?"} | ${r.provider ?? "?"} | ${r.amountEur ?? "?"} € | ${r.id}`,
    );

    const anschreiben = [
      `# Leistungsabrechnung ${batchDate}`,
      "",
      `Sehr geehrte Damen und Herren,`,
      "",
      `anbei reiche ich Belege für ${name} ein.`,
      "",
      `Summe: ${total.toFixed(2)} €`,
      "",
      ...lines,
      "",
      `Mit freundlichen Grüßen`,
      name,
      "",
      `_(Versichertennummer manuell einsetzen — nicht im Repo)_`,
    ].join("\n");

    const checkliste = [
      `# Checkliste Einreichung ${batchDate}`,
      "",
      `- [ ] Anschreiben geprüft`,
      `- [ ] Alle Anhänge vollständig`,
      `- [ ] Überweisungen vorhanden wo nötig`,
      `- [ ] Manuell an Nürnberger gesendet`,
      "",
      ...lines,
    ].join("\n");

    const a = await writeTextFile(
      ctx,
      `${folder}/anschreiben.md`,
      anschreiben,
      "text/markdown; charset=utf-8",
    );
    const c = await writeTextFile(
      ctx,
      `${folder}/checkliste.md`,
      checkliste,
      "text/markdown; charset=utf-8",
    );

    const einreichung = await createEinreichung({
      batchDate,
      rechnungIds: selected.map((r) => r.id),
      folderDrivePath: folder,
      anschreibenDriveFileId: a.id,
      checklisteDriveFileId: c.id,
      status: "entwurf",
    });

    return {
      einreichung,
      count: selected.length,
      total_eur: Math.round(total * 100) / 100,
      anschreiben_preview: anschreiben.slice(0, 2000),
      next:
        "Nach Prüfung finalize_einreichung mit Approval ausführen — kein Auto-Mail.",
    };
  },
});
