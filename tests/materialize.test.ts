import { describe, expect, it } from "vitest";
import { computeDueWindows } from "../agent/lib/materialize";

describe("computeDueWindows", () => {
  it("creates quarterly windows inside a year", () => {
    const start = new Date(Date.UTC(2026, 0, 1));
    const end = new Date(Date.UTC(2026, 11, 31));
    const windows = computeDueWindows(
      { name: "Kontrolle Hausarzt", cadenceMonths: 3 },
      start,
      end,
    );
    expect(windows.length).toBeGreaterThanOrEqual(4);
    expect(windows.some((w) => w.faelligVon.startsWith("2026-01"))).toBe(true);
    expect(windows.every((w) => w.title.includes("Kontrolle Hausarzt"))).toBe(
      true,
    );
  });

  it("handles 36-month checkup cadence", () => {
    const start = new Date(Date.UTC(2026, 0, 1));
    const end = new Date(Date.UTC(2026, 11, 31));
    const windows = computeDueWindows(
      { name: "Allgemeiner Checkup", cadenceMonths: 36 },
      start,
      end,
    );
    expect(windows.length).toBeGreaterThanOrEqual(1);
  });
});
