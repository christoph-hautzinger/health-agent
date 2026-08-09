import { defineTool } from "eve/tools";
import { z } from "zod";
import { listDriveFiles } from "../../../lib/drive_client";
import { resolveHealthPath, assertUnderRoots } from "../../../lib/paths";

export default defineTool({
  description: "List files in Health/Inbox (Drive blob drop folder).",
  inputSchema: z.object({
    relativeDir: z
      .string()
      .default("Inbox")
      .describe("Relative dir under Health/, default Inbox"),
  }),
  async execute({ relativeDir }, ctx) {
    const resolved = resolveHealthPath(relativeDir);
    assertUnderRoots(resolved, ["Inbox"]);
    return await listDriveFiles(ctx, resolved);
  },
});
