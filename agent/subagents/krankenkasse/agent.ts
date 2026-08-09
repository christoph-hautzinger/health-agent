import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Nürnberger HAT6 specialist: compliance gaps (Überweisung), ledger/Auskunft, payment tracking, prepare/finalize Einreichung. Sole authority for tariff rules.",
  model: "anthropic/claude-sonnet-4.5",
});
