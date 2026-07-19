import { describe, expect, it } from "vitest";
import { buildBelegBasename } from "../agent/lib/naming";
import { computeGaps, renderOffenMarkdown } from "../agent/lib/compliance";
import type { BelegSidecar } from "../agent/lib/beleg_schema";

describe("naming", () => {
  it("builds YYMMDD-provider-type", () => {
    expect(
      buildBelegBasename({
        date: "2026-03-12",
        provider: "Dr. Müller",
        type: "arzt_rechnung",
      }),
    ).toBe("260312-dr-muller-arzt-rechnung");
  });
});

describe("compliance gaps", () => {
  it("flags missing ueberweisung for facharzt", () => {
    const gaps = computeGaps([
      {
        path: "Inbox/x.yaml",
        data: {
          type: "arzt_rechnung",
          date: "2026-03-01",
          provider: "Ortho",
          status: "inbox",
          amount_eur: 120,
          is_hausarzt_primary: false,
          specialty: "orthopadie",
          gaps: [],
        } satisfies BelegSidecar,
      },
    ]);
    expect(gaps[0]?.gaps[0]).toMatch(/Überweisung/);
    expect(renderOffenMarkdown(gaps)).toContain("Überweisung");
  });
});
