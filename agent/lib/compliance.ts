import type { BelegSidecar } from "./beleg_schema";
import { findLinkedUeberweisung } from "./group";
import type { LedgerEntry } from "./ledger";
import { sumHeilpraktikerYtd } from "./ledger";
import { HAT6, isPrimarySpecialty } from "./reimbursement";

export function computeGaps(
  entries: LedgerEntry[],
  year = new Date().getFullYear(),
): Array<{ path: string; gaps: string[] }> {
  const heilYtd = sumHeilpraktikerYtd(entries, year);
  const results: Array<{ path: string; gaps: string[] }> = [];

  for (const e of entries) {
    if (e.data.status === "reimbursed" || e.data.status === "archived") {
      continue;
    }
    const gaps: string[] = [...(e.data.gaps ?? [])];

    if (e.data.type === "arzt_rechnung") {
      const primary =
        e.data.is_hausarzt_primary === true ||
        isPrimarySpecialty(e.data.specialty);
      if (!primary) {
        const link = findLinkedUeberweisung(entries, e.data);
        if (!link) {
          gaps.push(
            "Überweisung des Hausarztes fehlt für Facharzt-Rechnung",
          );
        }
      }
    }

    if (e.data.type === "heilpraktiker") {
      if (heilYtd > HAT6.heilpraktiker.maxRechnungsbetragEurPa) {
        gaps.push(
          "Heilpraktiker-Jahreshöchstbetrag (1.000 EUR Rechnungsbetrag) überschritten",
        );
      }
    }

    if (e.data.needs_input) {
      gaps.push(`Klärung nötig: ${e.data.needs_input}`);
    }

    if (gaps.length > 0) {
      results.push({ path: e.path, gaps: [...new Set(gaps)] });
    }
  }

  return results;
}

export function renderOffenMarkdown(
  gaps: Array<{ path: string; gaps: string[] }>,
): string {
  if (gaps.length === 0) {
    return "# Offen\n\nKeine offenen Lücken. Pipeline ist einreichbar.\n";
  }
  const lines = ["# Offen", "", "Folgende Dokumente/Lücken blockieren die Einreichung:", ""];
  for (const g of gaps) {
    lines.push(`## \`${g.path}\``);
    for (const item of g.gaps) {
      lines.push(`- ${item}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function withUpdatedGaps(
  data: BelegSidecar,
  gaps: string[],
): BelegSidecar {
  const unique = [...new Set(gaps)];
  return {
    ...data,
    gaps: unique,
    status: unique.length > 0 ? "blocked" : data.status === "blocked" ? "inbox" : data.status,
  };
}
