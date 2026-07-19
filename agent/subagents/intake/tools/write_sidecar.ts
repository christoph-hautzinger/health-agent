import { defineTool } from "eve/tools";
import { z } from "zod";
import { writeSidecar } from "../../../lib/drive_client";
import { BelegSidecarSchema } from "../../../lib/beleg_schema";
import { resolveKrankenkassePath, assertUnderRoots } from "../../../lib/paths";

export default defineTool({
  description:
    "Write or update the YAML sidecar next to a beleg under Inbox/ (or Bereit/).",
  inputSchema: z.object({
    belegRelativePath: z
      .string()
      .describe("Relative path to the beleg file, e.g. Inbox/scan.pdf"),
    sidecar: BelegSidecarSchema,
  }),
  async execute({ belegRelativePath, sidecar }, ctx) {
    const resolved = resolveKrankenkassePath(belegRelativePath);
    assertUnderRoots(resolved, ["Inbox", "Bereit"]);
    return await writeSidecar(ctx, resolved, sidecar);
  },
});
