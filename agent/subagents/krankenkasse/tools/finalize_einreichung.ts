import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import {
  listEinreichungen,
  setVorgangStatus,
  updateEinreichung,
  updateRechnung,
} from "../../../lib/airtable_repos";
import { loadLedgerFromAirtable } from "../../../lib/ledger_adapter";

export default defineTool({
  description:
    "After human approval: mark Einreichung + Rechnungen as eingereicht. Does NOT send email.",
  approval: always(),
  inputSchema: z.object({
    einreichungId: z.string().optional(),
    batchDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  }),
  async execute({ einreichungId, batchDate }) {
    const all = await listEinreichungen();
    const target =
      (einreichungId && all.find((e) => e.id === einreichungId)) ||
      (batchDate && all.find((e) => e.batchDate === batchDate)) ||
      all.find((e) => e.status === "entwurf");

    if (!target) {
      return { error: "Keine Einreichung (entwurf) gefunden." };
    }

    const updated = await updateEinreichung(target.id, {
      Status: "eingereicht",
    });

    for (const rid of target.rechnungIds) {
      await updateRechnung(rid, { Status: "eingereicht" });
    }

    const ledger = await loadLedgerFromAirtable();
    const vorgangIds = new Set(
      ledger
        .filter((e) => e.rechnungId && target.rechnungIds.includes(e.rechnungId))
        .map((e) => e.vorgangId)
        .filter((id): id is string => !!id),
    );
    for (const vid of vorgangIds) {
      await setVorgangStatus(vid, "eingereicht");
    }

    return {
      einreichung: updated,
      rechnungen: target.rechnungIds,
      next_step:
        "Bitte Anschreiben + Anhänge manuell an die Nürnberger senden. Kein Auto-Versand.",
    };
  },
});
