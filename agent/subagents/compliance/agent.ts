import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Check completeness against HAT6 rules, maintain OFFEN.md/ytd, move ready belege Inbox↔Bereit, and answer ledger questions (Heilpraktiker remaining, expected reimbursement, Hausarzt totals, missing docs).",
  model: "anthropic/claude-sonnet-4.5",
});
