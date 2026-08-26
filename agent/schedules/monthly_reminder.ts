import { defineSchedule } from "eve/schedules";
import slack from "../channels/slack";

export default defineSchedule({
  cron: "0 8 1 * *",
  async run({ to, waitUntil, appAuth }) {
    const channelId = process.env.SLACK_REMINDER_CHANNEL_ID;
    if (!channelId) {
      return;
    }
    waitUntil(
      to(slack, { channelId }).send(
        "Monats-Reminder: Prüfe Inbox/, Bereit/ und Offen/OFFEN.md. " +
          "Wenn etwas fehlt oder einreichbar ist, kurz im Channel melden. " +
          "Delegiere an compliance für Status.",
        { auth: appAuth },
      ),
    );
  },
});
