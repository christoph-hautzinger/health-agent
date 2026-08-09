import { defineSchedule } from "eve/schedules";
import slack from "../channels/slack";
import { materializeDueVorgaenge, buildPlannerDigest } from "../lib/materialize";
import { listOpenLuecken, listRechnungen } from "../lib/airtable_repos";

export default defineSchedule({
  cron: "0 8 1 * *",
  async run({ receive, waitUntil, appAuth }) {
    const channelId = process.env.SLACK_REMINDER_CHANNEL_ID;
    if (!channelId) return;

    let body =
      "Monats-Digest Health-Agent: bitte planner/krankenkasse prüfen.";
    try {
      const mat = await materializeDueVorgaenge({ monthsAhead: 12 });
      const digest = await buildPlannerDigest();
      const luecken = await listOpenLuecken();
      const unpaid = (await listRechnungen()).filter(
        (r) => r.paymentStatus === "unpaid",
      );
      const einreichbar = (await listRechnungen()).filter(
        (r) => r.status === "einreichbar",
      );
      body = [
        `Monats-Digest Health-Agent`,
        `Neu materialisiert: ${mat.created.length} Vorgänge (skip existing ${mat.skippedExisting})`,
        `Ohne Termin: ${digest.vorgaengeOhneTermin.length}`,
        `Offene Lücken: ${luecken.length}`,
        `Zahlungsoffen: ${unpaid.length}`,
        `Einreichbar: ${einreichbar.length}`,
        `Fenster: ${mat.window.from} → ${mat.window.to}`,
      ].join("\n");
    } catch (err) {
      body =
        `Monats-Digest fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}. ` +
        `Bitte Env (Airtable/Drive) prüfen.`;
    }

    waitUntil(
      receive(slack, {
        message: body,
        target: { channelId },
        auth: appAuth,
      }),
    );
  },
});
