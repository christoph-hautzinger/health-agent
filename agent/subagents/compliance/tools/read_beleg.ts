import { defineTool } from "eve/tools";
import { z } from "zod";
import { readTextFile, readSidecar } from "../../../lib/drive_client";
import { resolveKrankenkassePath, assertUnderRoots } from "../../../lib/paths";

export default defineTool({
  description:
    "Read a text/YAML beleg or sidecar by relative path under Krankenkasse/.",
  inputSchema: z.object({
    relativePath: z.string(),
    asSidecar: z.boolean().optional(),
  }),
  async execute({ relativePath, asSidecar }, ctx) {
    const resolved = resolveKrankenkassePath(relativePath);
    assertUnderRoots(resolved, [
      "Inbox",
      "Bereit",
      "Batches",
      "Archiv",
      "Offen",
      "Vertrag",
    ]);
    if (asSidecar || resolved.endsWith(".yaml") || resolved.endsWith(".yml")) {
      return await readSidecar(ctx, resolved);
    }
    const text = await readTextFile(ctx, resolved);
    return {
      path: resolved,
      text: text.slice(0, 50_000),
      truncated: text.length > 50_000,
    };
  },
});
