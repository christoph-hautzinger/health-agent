import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Check completeness against HAT6 rules, maintain OFFEN.md/ytd, move ready belege Inbox↔Bereit, answer ledger questions (Heilpraktiker remaining, expected reimbursement, Hausarzt totals, missing docs), track unpaid invoices, and mark bills paid.",
  model: "anthropic/claude-sonnet-4.5",
});
