import { defineTool } from "eve/tools";
import { z } from "zod";
import { bootstrapDriveTree } from "../../../lib/drive_client";

export default defineTool({
  description:
    "Create Health/ Drive folders (Vertrag, Inbox, Belege/{year}, Einreichungen) under HEALTH_DRIVE_ROOT_ID. Storage layout only — no domain status.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    const folders = await bootstrapDriveTree(ctx);
    return { folders, rootEnv: "HEALTH_DRIVE_ROOT_ID" };
  },
});
