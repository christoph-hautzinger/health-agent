import type { BelegSidecar, BelegType } from "./beleg_schema";

export function membersOfGroup(
  sidecars: Array<{ path: string; data: BelegSidecar }>,
  groupId: string,
): Array<{ path: string; data: BelegSidecar }> {
  return sidecars.filter((s) => s.data.group_id === groupId);
}

export function groupHasType(
  members: Array<{ path: string; data: BelegSidecar }>,
  type: BelegType,
): boolean {
  return members.some((m) => m.data.type === type);
}

export function findLinkedUeberweisung(
  sidecars: Array<{ path: string; data: BelegSidecar }>,
  invoice: BelegSidecar,
): string | undefined {
  if (invoice.links?.ueberweisung) return invoice.links.ueberweisung;
  if (!invoice.group_id) return undefined;
  const hit = membersOfGroup(sidecars, invoice.group_id).find(
    (m) => m.data.type === "ueberweisung",
  );
  return hit?.path;
}
