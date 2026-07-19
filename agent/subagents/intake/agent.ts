import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Classify new receipts, rename to YYMMDD-provider-type, write YAML sidecars under Inbox/, and ask when uncertain. Use for uploads and new belege.",
  model: "anthropic/claude-sonnet-4.5",
});
