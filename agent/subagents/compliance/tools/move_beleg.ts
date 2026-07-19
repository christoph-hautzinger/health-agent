import { defineTool } from "eve/tools";
import { z } from "zod";
import { moveBeleg } from "../../../lib/drive_client";

export default defineTool({
  description:
    "Move a beleg between Inbox and Bereit only (and sidecar if present).",
  inputSchema: z.object({
    fromRelativePath: z.string(),
    toDirRelative: z.enum(["Inbox", "Bereit"]),
  }),
  async execute({ fromRelativePath, toDirRelative }, ctx) {
    return await moveBeleg(
      ctx,
      fromRelativePath,
      toDirRelative,
      ["Inbox", "Bereit"],
      ["Inbox", "Bereit"],
    );
  },
});
