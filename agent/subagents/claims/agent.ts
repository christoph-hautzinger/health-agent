import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Prepare submission batches under Batches/Entwurf, finalize after human approval (no email send), and apply Nürnberger Erstattungs-PDF matching.",
  model: "anthropic/claude-sonnet-4.5",
});
