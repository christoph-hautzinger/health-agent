import { defineSchedule } from "eve/schedules";
import slack from "../channels/slack";

export default defineSchedule({
  cron: "0 8 1 * *",
  async run({ receive, waitUntil, appAuth }) {
    const channelId = process.env.SLACK_REMINDER_CHANNEL_ID;
    if (!channelId) {
      return;
    }
    waitUntil(
      receive(slack, {
        message:
          "Monats-Reminder: Prüfe Inbox/, Bereit/ und Offen/OFFEN.md. " +
          "Wenn etwas fehlt oder einreichbar ist, kurz im Channel melden. " +
          "Delegiere an compliance für Status.",
        target: { channelId },
        auth: appAuth,
      }),
    );
  },
});
