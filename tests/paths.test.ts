import { describe, expect, it } from "vitest";
import {
  PathEscapeError,
  resolveKrankenkassePath,
  assertUnderRoots,
  sidecarPathFor,
} from "../agent/lib/paths";

describe("resolveKrankenkassePath", () => {
  it("accepts normal relative paths", () => {
    expect(resolveKrankenkassePath("Inbox/scan.pdf")).toBe("Inbox/scan.pdf");
    expect(resolveKrankenkassePath("Batches/Entwurf/2026-03-12")).toBe(
      "Batches/Entwurf/2026-03-12",
    );
  });

  it("rejects parent traversal", () => {
    expect(() => resolveKrankenkassePath("../etc/passwd")).toThrow(
      PathEscapeError,
    );
    expect(() => resolveKrankenkassePath("Inbox/../../secret")).toThrow(
      PathEscapeError,
    );
    expect(() =>
      resolveKrankenkassePath("Batches/../Vertrag/../../../x"),
    ).toThrow(PathEscapeError);
  });

  it("rejects absolute and URL paths", () => {
    expect(() => resolveKrankenkassePath("/etc/passwd")).toThrow(
      PathEscapeError,
    );
    expect(() => resolveKrankenkassePath("https://evil.example/a")).toThrow(
      PathEscapeError,
    );
    expect(() => resolveKrankenkassePath("~/.ssh/id_rsa")).toThrow(
      PathEscapeError,
    );
  });

  it("rejects non-allowlisted roots", () => {
    expect(() => resolveKrankenkassePath("Secrets/key.yaml")).toThrow(
      PathEscapeError,
    );
  });

  it("assertUnderRoots enforces tool scopes", () => {
    const p = resolveKrankenkassePath("Inbox/a.pdf");
    expect(() => assertUnderRoots(p, ["Bereit"])).toThrow(PathEscapeError);
    expect(() => assertUnderRoots(p, ["Inbox"])).not.toThrow();
  });

  it("sidecarPathFor maps beleg to yaml", () => {
    expect(sidecarPathFor("Inbox/260312-dr-x-arzt-rechnung.pdf")).toBe(
      "Inbox/260312-dr-x-arzt-rechnung.yaml",
    );
    expect(sidecarPathFor("Inbox/foo.yaml")).toBe("Inbox/foo.yaml");
  });
});
