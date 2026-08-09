import { defineTool } from "eve/tools";
import { z } from "zod";
import { buildPlannerDigest } from "../../../lib/materialize";
import { listOpenLuecken } from "../../../lib/airtable_repos";

export default defineTool({
  description:
    "Digest: Vorgänge without Termin, open/vereinbarte Termine, and open Luecke count (read-only).",
  inputSchema: z.object({}),
  async execute() {
    const digest = await buildPlannerDigest();
    const luecken = await listOpenLuecken();
    return {
      ...digest,
      openLuecken: luecken.map((l) => ({
        id: l.id,
        gapType: l.gapType,
        message: l.message,
        vorgangId: l.vorgangId,
      })),
    };
  },
});
