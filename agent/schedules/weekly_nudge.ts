import { defineSchedule } from "eve/schedules";
import slack from "../channels/slack";
import { buildPlannerDigest } from "../lib/materialize";
import { listOpenLuecken, listRechnungen } from "../lib/airtable_repos";

export default defineSchedule({
  cron: "0 8 * * 1",
  async run({ receive, waitUntil, appAuth }) {
    const channelId = process.env.SLACK_REMINDER_CHANNEL_ID;
    if (!channelId) return;

    try {
      const digest = await buildPlannerDigest();
      const luecken = await listOpenLuecken();
      const unpaid = (await listRechnungen()).filter(
        (r) => r.paymentStatus === "unpaid",
      );
      const einreichbar = (await listRechnungen()).filter(
        (r) => r.status === "einreichbar",
      );

      const openCount =
        digest.vorgaengeOhneTermin.length +
        luecken.length +
        unpaid.length +
        einreichbar.length;
      if (openCount === 0) return;

      const message = [
        `Wöchentlicher Health-Nudge — offene Punkte:`,
        `- Vorgänge ohne Termin: ${digest.vorgaengeOhneTermin.length}`,
        `- Lücken: ${luecken.length}`,
        `- Zahlungsoffen: ${unpaid.length}`,
        `- Einreichbar: ${einreichbar.length}`,
      ].join("\n");

      waitUntil(
        receive(slack, {
          message,
          target: { channelId },
          auth: appAuth,
        }),
      );
    } catch {
      // silent — avoid weekly spam on misconfig
    }
  },
});
