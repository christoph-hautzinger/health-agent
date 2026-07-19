import { defineTool } from "eve/tools";
import { z } from "zod";
import { writeOffenMd } from "../../../lib/drive_client";

export default defineTool({
  description: "Overwrite Offen/OFFEN.md with the provided markdown status.",
  inputSchema: z.object({
    markdown: z.string().min(1),
  }),
  async execute({ markdown }, ctx) {
    await writeOffenMd(ctx, markdown);
    return { path: "Offen/OFFEN.md" };
  },
});
