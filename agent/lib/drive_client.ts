import { connect } from "@vercel/connect/eve";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import {
  assertUnderRoots,
  resolveKrankenkassePath,
  sidecarPathFor,
  type AllowedRoot,
} from "./paths";
import { BelegSidecarSchema, type BelegSidecar, YtdSchema } from "./beleg_schema";
import type { LedgerEntry } from "./ledger";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

export function driveAuth() {
  const connector =
    process.env.GOOGLE_DRIVE_CONNECTOR ?? "google/health-agent-drive";
  return connect({
    connector,
    // User-scoped: Slack caller authorizes their Drive.
    tokenParams: {
      scopes: [
        "https://www.googleapis.com/auth/drive.file",
      ],
    },
  });
}

export type ToolCtx = {
  // Structural match for eve ToolContext.getToken / requireAuth
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getToken: (provider: any, options?: any) => Promise<{ token: string }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requireAuth?: (provider: any) => never;
};


async function driveFetch(
  ctx: ToolCtx,
  pathAndQuery: string,
  init: RequestInit = {},
): Promise<Response> {
  const auth = driveAuth();
  const { token } = await ctx.getToken(auth);
  const res = await fetch(`${DRIVE_API}${pathAndQuery}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401 && ctx.requireAuth) {
    ctx.requireAuth(auth);
  }
  return res;
}

function rootFolderId(): string {
  const id = process.env.KRANKENKASSE_FOLDER_ID;
  if (!id) {
    throw new Error(
      "KRANKENKASSE_FOLDER_ID fehlt. Bitte Drive-Root-Ordner-ID setzen.",
    );
  }
  return id;
}

type DriveFile = {
  id: string;
  name: string;
  mimeType?: string;
  parents?: string[];
};

async function listChildren(
  ctx: ToolCtx,
  parentId: string,
): Promise<DriveFile[]> {
  const q = encodeURIComponent(
    `'${parentId}' in parents and trashed = false`,
  );
  const res = await driveFetch(
    ctx,
    `/files?q=${q}&fields=files(id,name,mimeType,parents)&pageSize=1000`,
  );
  if (!res.ok) {
    throw new Error(`Drive list failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { files?: DriveFile[] };
  return json.files ?? [];
}

/** Walk relative path segments under Krankenkasse root; return folder/file id. */
export async function resolveDriveId(
  ctx: ToolCtx,
  relativePath: string,
): Promise<{ id: string; name: string; mimeType?: string }> {
  const resolved = resolveKrankenkassePath(relativePath);
  const segments = resolved.split("/");
  let parentId = rootFolderId();
  let current: DriveFile | undefined;

  for (const seg of segments) {
    const children = await listChildren(ctx, parentId);
    current = children.find((c) => c.name === seg);
    if (!current) {
      throw new Error(`Pfad nicht gefunden in Drive: ${resolved} (fehlt: ${seg})`);
    }
    parentId = current.id;
  }

  if (!current) {
    throw new Error(`Pfad nicht gefunden: ${resolved}`);
  }
  return { id: current.id, name: current.name, mimeType: current.mimeType };
}

export async function ensureFolder(
  ctx: ToolCtx,
  relativeFolderPath: string,
): Promise<string> {
  const resolved = resolveKrankenkassePath(relativeFolderPath);
  const segments = resolved.split("/");
  let parentId = rootFolderId();

  for (const seg of segments) {
    const children = await listChildren(ctx, parentId);
    let folder = children.find(
      (c) =>
        c.name === seg &&
        c.mimeType === "application/vnd.google-apps.folder",
    );
    if (!folder) {
      folder = await createFolder(ctx, parentId, seg);
    }
    parentId = folder.id;
  }
  return parentId;
}

async function createFolder(
  ctx: ToolCtx,
  parentId: string,
  name: string,
): Promise<DriveFile> {
  const auth = driveAuth();
  const { token } = await ctx.getToken(auth);
  const res = await fetch(`${DRIVE_API}/files`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    }),
  });
  if (!res.ok) {
    throw new Error(`createFolder failed: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as DriveFile;
}

export async function listBelege(
  ctx: ToolCtx,
  relativeDir: string,
): Promise<Array<{ path: string; id: string; name: string }>> {
  const resolved = resolveKrankenkassePath(relativeDir);
  const { id } = await resolveDriveId(ctx, resolved);
  const children = await listChildren(ctx, id);
  return children
    .filter((c) => c.mimeType !== "application/vnd.google-apps.folder")
    .filter((c) => !c.name.endsWith(".yaml") && !c.name.endsWith(".yml"))
    .map((c) => ({
      path: `${resolved}/${c.name}`,
      id: c.id,
      name: c.name,
    }));
}

export async function readTextFile(
  ctx: ToolCtx,
  relativePath: string,
): Promise<string> {
  const resolved = resolveKrankenkassePath(relativePath);
  const { id } = await resolveDriveId(ctx, resolved);
  const res = await driveFetch(ctx, `/files/${id}?alt=media`);
  if (!res.ok) {
    throw new Error(`read failed: ${res.status} ${await res.text()}`);
  }
  return await res.text();
}

export async function writeTextFile(
  ctx: ToolCtx,
  relativePath: string,
  content: string,
  mimeType = "text/plain; charset=utf-8",
): Promise<{ path: string; id: string }> {
  const resolved = resolveKrankenkassePath(relativePath);
  const parts = resolved.split("/");
  const fileName = parts.pop()!;
  const parentRel = parts.join("/");
  const parentId = parentRel
    ? await ensureFolder(ctx, parentRel)
    : rootFolderId();

  // Update if exists
  const siblings = await listChildren(ctx, parentId);
  const existing = siblings.find((s) => s.name === fileName);
  const auth = driveAuth();
  const { token } = await ctx.getToken(auth);

  if (existing) {
    const res = await fetch(
      `${UPLOAD_API}/files/${existing.id}?uploadType=media`,
      {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": mimeType,
        },
        body: content,
      },
    );
    if (!res.ok) {
      throw new Error(`update failed: ${res.status} ${await res.text()}`);
    }
    return { path: resolved, id: existing.id };
  }

  const meta = {
    name: fileName,
    parents: [parentId],
  };
  const boundary = "healthagent_" + Date.now();
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    `${UPLOAD_API}/files?uploadType=multipart&fields=id,name`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  if (!res.ok) {
    throw new Error(`create file failed: ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { id: string };
  return { path: resolved, id: json.id };
}

export async function moveBeleg(
  ctx: ToolCtx,
  fromRelative: string,
  toDirRelative: string,
  allowedFrom: readonly AllowedRoot[],
  allowedTo: readonly AllowedRoot[],
): Promise<{ from: string; to: string }> {
  const from = resolveKrankenkassePath(fromRelative);
  const toDir = resolveKrankenkassePath(toDirRelative);
  assertUnderRoots(from, allowedFrom);
  assertUnderRoots(toDir, allowedTo);

  const file = await resolveDriveId(ctx, from);
  const destFolderId = await ensureFolder(ctx, toDir);

  // Get current parents
  const metaRes = await driveFetch(
    ctx,
    `/files/${file.id}?fields=parents,name`,
  );
  if (!metaRes.ok) {
    throw new Error(`meta failed: ${metaRes.status}`);
  }
  const meta = (await metaRes.json()) as { parents?: string[]; name: string };
  const prevParents = (meta.parents ?? []).join(",");

  const auth = driveAuth();
  const { token } = await ctx.getToken(auth);
  const res = await fetch(
    `${DRIVE_API}/files/${file.id}?addParents=${destFolderId}&removeParents=${prevParents}&fields=id,parents`,
    {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}` },
    },
  );
  if (!res.ok) {
    throw new Error(`move failed: ${res.status} ${await res.text()}`);
  }

  // Move sidecar if present
  try {
    const sideFrom = sidecarPathFor(from);
    const side = await resolveDriveId(ctx, sideFrom);
    const sideMetaRes = await driveFetch(
      ctx,
      `/files/${side.id}?fields=parents,name`,
    );
    const sideMeta = (await sideMetaRes.json()) as { parents?: string[] };
    await fetch(
      `${DRIVE_API}/files/${side.id}?addParents=${destFolderId}&removeParents=${(sideMeta.parents ?? []).join(",")}&fields=id`,
      {
        method: "PATCH",
        headers: { authorization: `Bearer ${token}` },
      },
    );
  } catch {
    // no sidecar — ok
  }

  return { from, to: `${toDir}/${meta.name}` };
}

export async function writeSidecar(
  ctx: ToolCtx,
  belegRelativePath: string,
  sidecar: BelegSidecar,
): Promise<{ path: string }> {
  const parsed = BelegSidecarSchema.parse(sidecar);
  const path = sidecarPathFor(belegRelativePath);
  assertUnderRoots(path, ["Inbox", "Bereit", "Batches", "Archiv", "Offen"]);
  await writeTextFile(ctx, path, stringifyYaml(parsed), "text/yaml; charset=utf-8");
  return { path };
}

export async function readSidecar(
  ctx: ToolCtx,
  belegOrSidecarRelative: string,
): Promise<{ path: string; data: BelegSidecar }> {
  const path = sidecarPathFor(belegOrSidecarRelative);
  const text = await readTextFile(ctx, path);
  const data = BelegSidecarSchema.parse(parseYaml(text));
  return { path, data };
}

export async function loadLedgerFromDirs(
  ctx: ToolCtx,
  dirs: string[],
): Promise<LedgerEntry[]> {
  const entries: LedgerEntry[] = [];
  for (const dir of dirs) {
    const resolved = resolveKrankenkassePath(dir);
    let folderId: string;
    try {
      folderId = (await resolveDriveId(ctx, resolved)).id;
    } catch {
      continue;
    }
    const children = await listChildren(ctx, folderId);
    for (const c of children) {
      if (!c.name.endsWith(".yaml") && !c.name.endsWith(".yml")) continue;
      const path = `${resolved}/${c.name}`;
      try {
        const text = await readTextFile(ctx, path);
        const data = BelegSidecarSchema.parse(parseYaml(text));
        entries.push({ path, data });
      } catch {
        // skip invalid
      }
    }
  }
  return entries;
}

export async function readYtd(
  ctx: ToolCtx,
  year = new Date().getFullYear(),
): Promise<ReturnType<typeof YtdSchema.parse>> {
  try {
    const text = await readTextFile(ctx, "Offen/ytd.yaml");
    return YtdSchema.parse(parseYaml(text));
  } catch {
    return YtdSchema.parse({
      year,
      heilpraktiker_rechnungsbetrag_eur: 0,
      selbstbehalt_verbraucht_eur: 0,
    });
  }
}

export async function writeYtd(
  ctx: ToolCtx,
  ytd: ReturnType<typeof YtdSchema.parse>,
): Promise<void> {
  await ensureFolder(ctx, "Offen");
  await writeTextFile(
    ctx,
    "Offen/ytd.yaml",
    stringifyYaml(YtdSchema.parse(ytd)),
    "text/yaml; charset=utf-8",
  );
}

export async function writeOffenMd(ctx: ToolCtx, markdown: string): Promise<void> {
  await ensureFolder(ctx, "Offen");
  await writeTextFile(ctx, "Offen/OFFEN.md", markdown, "text/markdown; charset=utf-8");
}

export async function bootstrapDriveTree(ctx: ToolCtx): Promise<string[]> {
  const folders = [
    "Vertrag",
    "Inbox",
    "Bereit",
    "Offen",
    "Batches",
    "Batches/Entwurf",
    "Batches/Eingereicht",
    "Batches/Erstattet",
    "Archiv",
  ];
  for (const f of folders) {
    await ensureFolder(ctx, f);
  }
  await writeOffenMd(
    ctx,
    "# Offen\n\nKeine offenen Lücken.\n",
  );
  await writeYtd(ctx, {
    year: new Date().getFullYear(),
    heilpraktiker_rechnungsbetrag_eur: 0,
    selbstbehalt_verbraucht_eur: 0,
    updated_at: new Date().toISOString(),
  });
  return folders;
}
