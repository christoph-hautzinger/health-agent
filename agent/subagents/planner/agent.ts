import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Materialize Vorgänge from Planregeln, track Termine statuses, and produce digests of due items without appointments. Does not decide Überweisung rules.",
  model: "anthropic/claude-sonnet-4.5",
});
