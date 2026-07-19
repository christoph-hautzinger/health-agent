import { defineTool } from "eve/tools";
import { z } from "zod";
import { listBelege } from "../../../lib/drive_client";
import { resolveKrankenkassePath, assertUnderRoots } from "../../../lib/paths";

export default defineTool({
  description:
    "List beleg files (non-YAML) under a relative Krankenkasse directory such as Inbox or Bereit.",
  inputSchema: z.object({
    relativeDir: z
      .string()
      .describe("Relative path under Krankenkasse/, e.g. Inbox"),
  }),
  async execute({ relativeDir }, ctx) {
    const resolved = resolveKrankenkassePath(relativeDir);
    assertUnderRoots(resolved, [
      "Inbox",
      "Bereit",
      "Batches",
      "Archiv",
      "Offen",
      "Vertrag",
    ]);
    return await listBelege(ctx, resolved);
  },
});
