import { defineTool } from "eve/tools";
import { z } from "zod";
import { moveBeleg } from "../../../lib/drive_client";

export default defineTool({
  description:
    "Move a beleg (and sidecar if present) between allowed folders. Intake may only move within Inbox or Inbox→Bereit is compliance-owned; intake: Inbox only rearrangements via Inbox target.",
  inputSchema: z.object({
    fromRelativePath: z.string(),
    toDirRelative: z.string().describe("Destination directory, e.g. Inbox"),
  }),
  async execute({ fromRelativePath, toDirRelative }, ctx) {
    return await moveBeleg(
      ctx,
      fromRelativePath,
      toDirRelative,
      ["Inbox"],
      ["Inbox"],
    );
  },
});
