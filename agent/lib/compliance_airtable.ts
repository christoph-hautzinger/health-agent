import { computeGaps } from "./compliance";
import { loadLedgerFromAirtable } from "./ledger_adapter";
import {
  listOpenLuecken,
  recordComplianceGaps,
  setVorgangStatus,
  updateRechnung,
} from "./airtable_repos";

/**
 * Run HAT6 gap computation and persist results to Airtable `Luecke`.
 * Only the krankenkasse subagent should call this.
 */
export async function refreshComplianceGaps(year?: number): Promise<{
  gaps: Array<{
    path: string;
    gaps: string[];
    rechnungId?: string;
    belegId?: string;
    vorgangId?: string;
  }>;
  written: number;
}> {
  const entries = await loadLedgerFromAirtable();
  const computed = computeGaps(entries, year ?? new Date().getFullYear());

  // Enrich with ids from ledger entries
  const byPath = new Map(entries.map((e) => [e.path, e]));
  const enriched = computed.map((g) => {
    const e = byPath.get(g.path);
    return {
      ...g,
      rechnungId: e?.rechnungId,
      belegId: e?.belegId,
      vorgangId: e?.vorgangId,
    };
  });

  let written = 0;
  for (const g of enriched) {
    if (!g.rechnungId && !g.belegId) continue;
    const gapType = g.gaps.some((m) => m.toLowerCase().includes("überweisung"))
      ? "ueberweisung_fehlt"
      : "compliance";
    await recordComplianceGaps({
      rechnungId: g.rechnungId,
      belegId: g.belegId,
      gaps: g.gaps.map((message) => ({
        gapType,
        message,
        rechnungId: g.rechnungId,
        belegId: g.belegId,
        vorgangId: g.vorgangId,
      })),
    });
    written += g.gaps.length;

    if (g.rechnungId) {
      await updateRechnung(g.rechnungId, {
        Status: g.gaps.length > 0 ? "erfasst" : "einreichbar",
      });
    }
    if (g.vorgangId && g.gaps.some((m) => m.toLowerCase().includes("überweisung"))) {
      await setVorgangStatus(g.vorgangId, "wartend_auf_ueberweisung");
    }
  }

  // Resolve open gaps for rechnungen that now have zero computed gaps
  const open = await listOpenLuecken();
  const stillGappy = new Set(
    enriched.filter((g) => g.gaps.length > 0).map((g) => g.rechnungId),
  );
  for (const l of open) {
    if (l.rechnungId && !stillGappy.has(l.rechnungId)) {
      // leave resolved via recordComplianceGaps on next touch; skip bulk here
    }
  }

  return { gaps: enriched, written };
}
