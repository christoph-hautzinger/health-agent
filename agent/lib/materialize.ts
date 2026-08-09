import type { Planregel, Vorgang } from "./domain";
import {
  createVorgang,
  findVorgangByPlanregelWindow,
  listPlanregeln,
  listTermine,
  listVorgaenge,
} from "./airtable_repos";

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  // clamp overflow (e.g. Jan 31 + 1 month)
  if (d.getDate() < day) d.setDate(0);
  return d;
}

function startOfMonth(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

function endOfMonth(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
}

/**
 * Compute due windows for a plan rule inside [windowStart, windowEnd].
 * Windows are cadence-aligned from the UTC year start of windowStart's year,
 * walking forward/backward by cadenceMonths.
 */
export function computeDueWindows(
  rule: Pick<Planregel, "cadenceMonths" | "name">,
  windowStart: Date,
  windowEnd: Date,
): Array<{ faelligVon: string; faelligBis: string; jahr: number; title: string }> {
  const cadence = rule.cadenceMonths;
  if (cadence <= 0) return [];

  const origin = new Date(Date.UTC(windowStart.getUTCFullYear() - 1, 0, 1));
  const results: Array<{
    faelligVon: string;
    faelligBis: string;
    jahr: number;
    title: string;
  }> = [];

  let cursor = origin;
  // walk until past windowEnd + one cadence
  const hardStop = addMonths(windowEnd, cadence);
  while (cursor <= hardStop) {
    const von = startOfMonth(cursor);
    const bisDate = endOfMonth(addMonths(von, cadence - 1));
    if (bisDate >= windowStart && von <= windowEnd) {
      results.push({
        faelligVon: toIsoDate(von),
        faelligBis: toIsoDate(bisDate),
        jahr: von.getUTCFullYear(),
        title: `${rule.name} (${toIsoDate(von).slice(0, 7)})`,
      });
    }
    cursor = addMonths(cursor, cadence);
  }
  return results;
}

export async function materializeDueVorgaenge(opts?: {
  monthsAhead?: number;
  now?: Date;
}): Promise<{
  created: Vorgang[];
  skippedExisting: number;
  rules: number;
  window: { from: string; to: string };
}> {
  const now = opts?.now ?? new Date();
  const monthsAhead = opts?.monthsAhead ?? 12;
  const windowStart = startOfMonth(now);
  const windowEnd = endOfMonth(addMonths(windowStart, monthsAhead - 1));

  const rules = await listPlanregeln(true);
  const created: Vorgang[] = [];
  let skippedExisting = 0;

  for (const rule of rules) {
    const windows = computeDueWindows(rule, windowStart, windowEnd);
    for (const w of windows) {
      const existing = await findVorgangByPlanregelWindow(
        rule.id,
        w.faelligVon,
        w.faelligBis,
      );
      if (existing) {
        skippedExisting += 1;
        continue;
      }
      created.push(
        await createVorgang({
          title: w.title,
          status: "geplant",
          planregelId: rule.id,
          faelligVon: w.faelligVon,
          faelligBis: w.faelligBis,
          jahr: w.jahr,
        }),
      );
    }
  }

  return {
    created,
    skippedExisting,
    rules: rules.length,
    window: { from: toIsoDate(windowStart), to: toIsoDate(windowEnd) },
  };
}

export async function buildPlannerDigest(): Promise<{
  vorgaengeOhneTermin: Array<{ id: string; title: string; faelligBis: string }>;
  offeneTermine: Array<{ id: string; vorgangId: string; status: string }>;
  totals: { vorgaenge: number; termine: number };
}> {
  const vorgaenge = await listVorgaenge();
  const active = vorgaenge.filter(
    (v) =>
      v.status !== "abgeschlossen" &&
      v.status !== "abgebrochen" &&
      v.status !== "eingereicht",
  );
  const termine = await listTermine();
  const byVorgang = new Set(termine.map((t) => t.vorgangId));
  const vorgaengeOhneTermin = active
    .filter((v) => !byVorgang.has(v.id))
    .map((v) => ({
      id: v.id,
      title: v.title,
      faelligBis: v.faelligBis,
    }));
  const offeneTermine = termine
    .filter((t) => t.status === "offen" || t.status === "vereinbart")
    .map((t) => ({
      id: t.id,
      vorgangId: t.vorgangId,
      status: t.status,
    }));

  return {
    vorgaengeOhneTermin,
    offeneTermine,
    totals: { vorgaenge: active.length, termine: termine.length },
  };
}
