/** Allowed top-level folders under Health/ (Drive blob store). */
export const ALLOWED_ROOTS = [
  "Vertrag",
  "Inbox",
  "Belege",
  "Einreichungen",
] as const;

export type AllowedRoot = (typeof ALLOWED_ROOTS)[number];

export class PathEscapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PathEscapeError";
  }
}

/**
 * Resolve a model-supplied relative path under Health/.
 * Rejects `..`, absolute paths, URLs, and any escape outside the allowlist.
 */
export function resolveHealthPath(relativePath: string): string {
  if (typeof relativePath !== "string" || relativePath.trim() === "") {
    throw new PathEscapeError("Pfad fehlt oder ist leer.");
  }

  const raw = relativePath.trim().replace(/\\/g, "/");

  if (
    raw.startsWith("/") ||
    raw.startsWith("~") ||
    /^[a-zA-Z]:/.test(raw) ||
    raw.includes("://")
  ) {
    throw new PathEscapeError(
      `Pfad unerlaubt (absolut/URL): ${relativePath}`,
    );
  }

  const segments = raw.split("/").filter((s) => s.length > 0);

  if (segments.length === 0) {
    throw new PathEscapeError("Pfad unerlaubt (leer nach Normalisierung).");
  }

  for (const seg of segments) {
    if (seg === "." || seg === "..") {
      throw new PathEscapeError(
        `Pfad unerlaubt (enthält '.' oder '..'): ${relativePath}`,
      );
    }
    if (seg.includes("\0")) {
      throw new PathEscapeError("Pfad unerlaubt (Null-Byte).");
    }
  }

  const top = segments[0] as AllowedRoot;
  if (!ALLOWED_ROOTS.includes(top)) {
    throw new PathEscapeError(
      `Pfad unerlaubt (Top-Level nicht in Allowlist): ${top}`,
    );
  }

  return segments.join("/");
}

/** @deprecated Use resolveHealthPath — alias kept for gradual renames. */
export const resolveKrankenkassePath = resolveHealthPath;

/** Assert path is under one of the given top-level roots. */
export function assertUnderRoots(
  resolvedRelative: string,
  roots: readonly AllowedRoot[],
): void {
  const top = resolvedRelative.split("/")[0] as AllowedRoot;
  if (!roots.includes(top)) {
    throw new PathEscapeError(
      `Pfad unerlaubt für dieses Tool (erwartet ${roots.join("|")}): ${resolvedRelative}`,
    );
  }
}
