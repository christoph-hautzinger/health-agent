import type { BelegSidecar } from "./beleg_schema";

export const HAT6 = {
  selbstbehaltEurPa: 600,
  heilpraktiker: {
    rate: 0.75,
    maxRechnungsbetragEurPa: 1000,
  },
  ambulant: {
    rateDefault: 0.75,
    rateWithHausarzt: 1.0,
  },
  medikament: {
    rateGenerikum: 1.0,
    rateOriginal: 0.75,
  },
  hilfsmittel: {
    rate: 0.75,
  },
} as const;

const PRIMARIES = new Set([
  "hausarzt",
  "allgemeinmedizin",
  "praktischer_arzt",
  "internist_hausaerztlich",
  "augen",
  "frauen",
  "kinder",
  "notfall",
  "bereitschaft",
]);

export function isPrimarySpecialty(specialty?: string): boolean {
  if (!specialty) return false;
  return PRIMARIES.has(specialty.toLowerCase().trim());
}

export function estimateLineReimbursement(beleg: BelegSidecar): {
  amount: number;
  rate: number;
  assumptions: string[];
} {
  const assumptions: string[] = [];
  const base = beleg.amount_eur ?? 0;
  if (base <= 0) {
    return { amount: 0, rate: 0, assumptions: ["Kein Betrag im Sidecar"] };
  }

  switch (beleg.type) {
    case "heilpraktiker": {
      assumptions.push("GebüH-fähig angenommen; Psychotherapie ausgeschlossen");
      return {
        amount: round2(base * HAT6.heilpraktiker.rate),
        rate: HAT6.heilpraktiker.rate,
        assumptions,
      };
    }
    case "hilfsmittel": {
      assumptions.push("Verordnung liegt vor");
      return {
        amount: round2(base * HAT6.hilfsmittel.rate),
        rate: HAT6.hilfsmittel.rate,
        assumptions,
      };
    }
    case "medikament": {
      const rate =
        beleg.is_generikum === false
          ? HAT6.medikament.rateOriginal
          : HAT6.medikament.rateGenerikum;
      if (beleg.is_generikum !== false) {
        assumptions.push("Generikum bzw. kein Original ohne Generikum angenommen");
      } else {
        assumptions.push("Originalpräparat (75 %)");
      }
      return { amount: round2(base * rate), rate, assumptions };
    }
    case "arzt_rechnung": {
      const primary =
        beleg.is_hausarzt_primary === true ||
        isPrimarySpecialty(beleg.specialty);
      const rate = primary
        ? HAT6.ambulant.rateWithHausarzt
        : HAT6.ambulant.rateDefault;
      assumptions.push(
        primary
          ? "Hausarzt-/Primärarzt-Erstbehandlung → 100 %"
          : "Ohne Hausarzt-Erstbehandlung → 75 % (Überweisung vorausgesetzt)",
      );
      return { amount: round2(base * rate), rate, assumptions };
    }
    default:
      assumptions.push("Kein Tarifsatz für diesen Typ — 0 angesetzt");
      return { amount: 0, rate: 0, assumptions };
  }
}

export function applySelbstbehalt(args: {
  grossExpected: number;
  selbstbehaltVerbrauchtEur: number;
  selbstbehaltCapEur?: number;
}): { netExpected: number; selbstbehaltApplied: number; restSelbstbehalt: number } {
  const cap = args.selbstbehaltCapEur ?? HAT6.selbstbehaltEurPa;
  const rest = Math.max(0, cap - args.selbstbehaltVerbrauchtEur);
  const applied = Math.min(rest, Math.max(0, args.grossExpected));
  return {
    netExpected: round2(Math.max(0, args.grossExpected - applied)),
    selbstbehaltApplied: round2(applied),
    restSelbstbehalt: round2(rest - applied),
  };
}

export function heilpraktikerRemaining(args: {
  ytdRechnungsbetragEur: number;
  maxRechnungsbetragEurPa?: number;
}): {
  remainingInvoiceCapEur: number;
  remainingExpectedErstattungEur: number;
} {
  const max =
    args.maxRechnungsbetragEurPa ??
    HAT6.heilpraktiker.maxRechnungsbetragEurPa;
  const remainingInvoiceCapEur = round2(
    Math.max(0, max - args.ytdRechnungsbetragEur),
  );
  return {
    remainingInvoiceCapEur,
    remainingExpectedErstattungEur: round2(
      remainingInvoiceCapEur * HAT6.heilpraktiker.rate,
    ),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
