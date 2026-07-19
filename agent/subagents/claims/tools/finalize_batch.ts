import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import {
  ensureFolder,
  listBelege,
  moveBeleg,
  readTextFile,
  writeTextFile,
  writeSidecar,
  readSidecar,
} from "../../../lib/drive_client";
import { resolveKrankenkassePath } from "../../../lib/paths";

export default defineTool({
  description:
    "After human approval: move Bereit/ belege into Batches/Eingereicht/YYYY-MM-DD and mark sidecars submitted. Does NOT send email.",
  approval: always(),
  inputSchema: z.object({
    batchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  async execute({ batchDate }, ctx) {
    const dest = resolveKrankenkassePath(
      `Batches/Eingereicht/${batchDate}`,
    );
    await ensureFolder(ctx, dest);

    let anschreiben: string | null = null;
    try {
      anschreiben = await readTextFile(
        ctx,
        `Batches/Entwurf/${batchDate}/anschreiben.md`,
      );
      await writeTextFile(
        ctx,
        `${dest}/anschreiben.md`,
        anschreiben,
        "text/markdown; charset=utf-8",
      );
    } catch {
      // optional
    }

    const ready = await listBelege(ctx, "Bereit");
    const moved: string[] = [];
    for (const f of ready) {
      const result = await moveBeleg(
        ctx,
        f.path,
        dest,
        ["Bereit"],
        ["Batches"],
      );
      moved.push(result.to);
      try {
        const side = await readSidecar(ctx, result.to);
        await writeSidecar(ctx, result.to, {
          ...side.data,
          status: "submitted",
          gaps: side.data.gaps ?? [],
        });
      } catch {
        // ignore
      }
    }

    return {
      dest,
      moved,
      anschreiben_preview: anschreiben?.slice(0, 4000) ?? null,
      next_step:
        "Bitte Anschreiben + Anhänge manuell an die Nürnberger senden. Kein Auto-Versand.",
    };
  },
});
