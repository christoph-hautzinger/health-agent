import { connect } from "@vercel/connect/eve";
import {
  assertUnderRoots,
  resolveHealthPath,
  type AllowedRoot,
} from "./paths";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

export function driveAuth() {
  const connector =
    process.env.GOOGLE_DRIVE_CONNECTOR ?? "google/health-agent-drive";
  return connect({
    connector,
    tokenParams: {
      scopes: ["https://www.googleapis.com/auth/drive.file"],
    },
  });
}

export type ToolCtx = {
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
  const id =
    process.env.HEALTH_DRIVE_ROOT_ID ?? process.env.KRANKENKASSE_FOLDER_ID;
  if (!id) {
    throw new Error(
      "HEALTH_DRIVE_ROOT_ID fehlt. Bitte Drive-Root-Ordner-ID (Health/) setzen.",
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

/** Walk relative path segments under Health root; return folder/file id. */
export async function resolveDriveId(
  ctx: ToolCtx,
  relativePath: string,
): Promise<{ id: string; name: string; mimeType?: string }> {
  const resolved = resolveHealthPath(relativePath);
  const segments = resolved.split("/");
  let parentId = rootFolderId();
  let current: DriveFile | undefined;

  for (const seg of segments) {
    const children = await listChildren(ctx, parentId);
    current = children.find((c) => c.name === seg);
    if (!current) {
      throw new Error(
        `Pfad nicht gefunden in Drive: ${resolved} (fehlt: ${seg})`,
      );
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
  const resolved = resolveHealthPath(relativeFolderPath);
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

export async function listDriveFiles(
  ctx: ToolCtx,
  relativeDir: string,
): Promise<Array<{ path: string; id: string; name: string }>> {
  const resolved = resolveHealthPath(relativeDir);
  const { id } = await resolveDriveId(ctx, resolved);
  const children = await listChildren(ctx, id);
  return children
    .filter((c) => c.mimeType !== "application/vnd.google-apps.folder")
    .map((c) => ({
      path: `${resolved}/${c.name}`,
      id: c.id,
      name: c.name,
    }));
}

/** @deprecated alias — prefer listDriveFiles */
export const listBelege = listDriveFiles;

export async function readTextFile(
  ctx: ToolCtx,
  relativePath: string,
): Promise<string> {
  const resolved = resolveHealthPath(relativePath);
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
  const resolved = resolveHealthPath(relativePath);
  const parts = resolved.split("/");
  const fileName = parts.pop()!;
  const parentRel = parts.join("/");
  const parentId = parentRel
    ? await ensureFolder(ctx, parentRel)
    : rootFolderId();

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

export async function moveDriveFile(
  ctx: ToolCtx,
  fromRelative: string,
  toDirRelative: string,
  allowedFrom: readonly AllowedRoot[],
  allowedTo: readonly AllowedRoot[],
): Promise<{ from: string; to: string; id: string }> {
  const from = resolveHealthPath(fromRelative);
  const toDir = resolveHealthPath(toDirRelative);
  assertUnderRoots(from, allowedFrom);
  assertUnderRoots(toDir, allowedTo);

  const file = await resolveDriveId(ctx, from);
  const destFolderId = await ensureFolder(ctx, toDir);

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

  return { from, to: `${toDir}/${meta.name}`, id: file.id };
}

/** @deprecated alias */
export const moveBeleg = moveDriveFile;

export async function bootstrapDriveTree(ctx: ToolCtx): Promise<string[]> {
  const year = String(new Date().getFullYear());
  const folders = [
    "Vertrag",
    "Inbox",
    `Belege/${year}`,
    "Einreichungen",
  ];
  for (const f of folders) {
    await ensureFolder(ctx, f);
  }
  return folders;
}
