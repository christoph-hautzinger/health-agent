import { defineTool } from "eve/tools";
import { z } from "zod";
import { moveDriveFile } from "../../../lib/drive_client";
import { updateBelegMeta } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Move a file from Inbox/ to Belege/{yyyy}/ (storage only). Optionally update Beleg.drivePath.",
  inputSchema: z.object({
    fromRelative: z.string(),
    toDirRelative: z
      .string()
      .describe("e.g. Belege/2026"),
    belegId: z.string().optional(),
  }),
  async execute({ fromRelative, toDirRelative, belegId }, ctx) {
    const moved = await moveDriveFile(
      ctx,
      fromRelative,
      toDirRelative,
      ["Inbox"],
      ["Belege"],
    );
    if (belegId) {
      await updateBelegMeta(belegId, { drivePath: moved.to });
    }
    return moved;
  },
});
