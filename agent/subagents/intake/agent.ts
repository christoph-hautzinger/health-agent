import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Scan Drive Inbox, create Airtable Beleg records with Drive file IDs, classify types, and link to Vorgänge. Use for new uploads.",
  model: "anthropic/claude-sonnet-4.5",
});
