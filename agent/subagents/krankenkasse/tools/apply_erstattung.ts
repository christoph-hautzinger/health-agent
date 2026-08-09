import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  getOrCreateTarifJahr,
  updateEinreichung,
  updateRechnung,
  updateTarifJahr,
} from "../../../lib/airtable_repos";
import { loadLedgerFromAirtable } from "../../../lib/ledger_adapter";

export default defineTool({
  description:
    "Apply Erstattung amounts to Rechnungen and update TarifJahr selbstbehalt/heilpraktiker YTD.",
  inputSchema: z.object({
    items: z.array(
      z.object({
        rechnungId: z.string(),
        reimbursedEur: z.number().nonnegative(),
      }),
    ),
    einreichungId: z.string().optional(),
    year: z.number().int().optional(),
  }),
  async execute({ items, einreichungId, year: yearIn }) {
    const year = yearIn ?? new Date().getFullYear();
    const updated = [];
    for (const item of items) {
      updated.push(
        await updateRechnung(item.rechnungId, {
          ReimbursedEur: item.reimbursedEur,
          Status: "erstattet",
        }),
      );
    }

    if (einreichungId) {
      await updateEinreichung(einreichungId, { Status: "erstattet" });
    }

    const ledger = await loadLedgerFromAirtable();
    const heil = ledger
      .filter(
        (e) =>
          e.data.type === "heilpraktiker" &&
          Number(e.data.date.slice(0, 4)) === year,
      )
      .reduce((s, e) => s + (e.data.amount_eur ?? 0), 0);

    const tarif = await getOrCreateTarifJahr(year);
    const totalReimbursed = items.reduce((s, i) => s + i.reimbursedEur, 0);
    // Selbstbehalt: crude increment by unreimbursed portion of applied batch
    const batchAmount = ledger
      .filter((e) => items.some((i) => i.rechnungId === e.rechnungId))
      .reduce((s, e) => s + (e.data.amount_eur ?? 0), 0);
    const sbDelta = Math.max(0, batchAmount - totalReimbursed);
    const nextSb = Math.min(
      600,
      tarif.selbstbehaltVerbrauchtEur + sbDelta,
    );

    const tarifUpdated = await updateTarifJahr(tarif.id, {
      heilpraktikerYtdEur: heil,
      selbstbehaltVerbrauchtEur: nextSb,
    });

    return { updated, tarifJahr: tarifUpdated };
  },
});
