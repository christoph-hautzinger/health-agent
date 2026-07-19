import { describe, expect, it } from "vitest";
import { BelegSidecarSchema } from "../agent/lib/beleg_schema";

describe("payment sidecar fields", () => {
  it("accepts unpaid invoice sidecar", () => {
    const parsed = BelegSidecarSchema.parse({
      type: "arzt_rechnung",
      date: "2026-03-12",
      provider: "Dr Test",
      status: "inbox",
      amount_eur: 99,
      payment_status: "unpaid",
    });
    expect(parsed.payment_status).toBe("unpaid");
    expect(parsed.gaps).toEqual([]);
  });

  it("accepts paid fields", () => {
    const parsed = BelegSidecarSchema.parse({
      type: "medikament",
      date: "2026-03-12",
      provider: "Apollo",
      status: "ready",
      amount_eur: 12.5,
      payment_status: "paid",
      paid_at: "2026-03-13",
      paid_amount_eur: 12.5,
    });
    expect(parsed.payment_status).toBe("paid");
    expect(parsed.paid_at).toBe("2026-03-13");
  });

  it("allows missing payment_status for non-invoice types", () => {
    const parsed = BelegSidecarSchema.parse({
      type: "ueberweisung",
      date: "2026-03-12",
      provider: "HA",
      status: "inbox",
    });
    expect(parsed.payment_status).toBeUndefined();
  });
});
