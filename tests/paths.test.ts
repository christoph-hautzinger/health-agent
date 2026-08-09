import { describe, expect, it } from "vitest";
import {
  PathEscapeError,
  resolveHealthPath,
  assertUnderRoots,
} from "../agent/lib/paths";

describe("resolveHealthPath", () => {
  it("accepts normal relative paths", () => {
    expect(resolveHealthPath("Inbox/scan.pdf")).toBe("Inbox/scan.pdf");
    expect(resolveHealthPath("Belege/2026/a.pdf")).toBe("Belege/2026/a.pdf");
    expect(resolveHealthPath("Einreichungen/2026-03-12")).toBe(
      "Einreichungen/2026-03-12",
    );
  });

  it("rejects parent traversal", () => {
    expect(() => resolveHealthPath("../etc/passwd")).toThrow(PathEscapeError);
    expect(() => resolveHealthPath("Inbox/../../secret")).toThrow(
      PathEscapeError,
    );
  });

  it("rejects absolute and URL paths", () => {
    expect(() => resolveHealthPath("/etc/passwd")).toThrow(PathEscapeError);
    expect(() => resolveHealthPath("https://evil.example/a")).toThrow(
      PathEscapeError,
    );
    expect(() => resolveHealthPath("~/.ssh/id_rsa")).toThrow(PathEscapeError);
  });

  it("rejects non-allowlisted roots", () => {
    expect(() => resolveHealthPath("Secrets/key.yaml")).toThrow(
      PathEscapeError,
    );
    expect(() => resolveHealthPath("Bereit/x.pdf")).toThrow(PathEscapeError);
  });

  it("assertUnderRoots enforces tool scopes", () => {
    const p = resolveHealthPath("Inbox/a.pdf");
    expect(() => assertUnderRoots(p, ["Belege"])).toThrow(PathEscapeError);
    expect(() => assertUnderRoots(p, ["Inbox"])).not.toThrow();
  });
});
