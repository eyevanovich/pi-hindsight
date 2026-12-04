import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prepareRelease } from "../scripts/prepare-release.mjs";

const repository = "eyevanovich/pi-hindsight";
const now = "2026-12-03";
const upstreamChangelog = "# Changelog\n\n## [0.13.0] - 2026-09-16\n\n- Upstream history.\n";
const runtime = 'export const PI_HINDSIGHT_VERSION = "0.13.0";\n';
const roots = [];

beforeEach(() => {
  for (const key of execFileSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" })
    .trim()
    .split("\n")) {
    vi.stubEnv(key.trim(), undefined);
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "pi-hindsight-release-"));
  roots.push(root);
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const write = (path, data) => writeFileSync(join(root, path), data);
  const read = (path) => readFileSync(join(root, path), "utf8");
  const packageJson = { name: "@eyevanovich/pi-hindsight", version: "0.13.0" };
  const lock = {
    ...packageJson,
    lockfileVersion: 3,
    packages: { "": packageJson, "node_modules/example": { version: "1.2.3" } },
  };
  git("init", "-b", "main", "-q");
  git("config", "user.name", "Release Test");
  git("config", "user.email", "release-test@example.com");
  mkdirSync(join(root, "extensions"));
  write("package.json", JSON.stringify(packageJson));
  write("package-lock.json", JSON.stringify(lock));
  write("extensions/version.ts", runtime);
  write("CHANGELOG.md", upstreamChangelog);
  git("add", ".");
  git("commit", "-qm", "feat: archived upstream change");
  const firstReleaseBase = git("rev-parse", "HEAD");
  const pullRequests = new Map();
  function commit(title, body = "", overrides = {}) {
    git("commit", "--allow-empty", "-qm", title);
    const sha = git("rev-parse", "HEAD");
    pullRequests.set(sha, [
      {
        number: pullRequests.size + 1,
        title,
        body,
        merged_at: now,
        merge_commit_sha: sha,
        base: { ref: "main", repo: { full_name: repository } },
        ...overrides,
      },
    ]);
  }
  return {
    git,
    read,
    write,
    commit,
    lock,
    release: () =>
      prepareRelease({
        root,
        firstReleaseBase,
        repository,
        defaultBranch: "main",
        date: now,
        lookup: (sha) => pullRequests.get(sha) ?? [],
      }),
  };
}

describe("prepare release", () => {
  it("uses merged fork PRs after the handoff and preserves upstream history", () => {
    const repo = fixture();
    repo.git("tag", "-a", "v0.13.0", "-m", "Upstream release");
    repo.commit("feat!: upstream change", "", {
      base: { ref: "main", repo: { full_name: "luxus/pi-hindsight" } },
    });
    repo.commit("fix: retry logic");
    repo.commit(
      "feat(release): use an App",
      "## What Changed\n\n- Publish from a verified tag.\n\n## Notes\n\n- Not a changelog entry.",
    );
    const { tag, notes } = repo.release();
    expect(tag).toBe("v0.14.0");
    expect(notes).toContain("- Publish from a verified tag. (#3)");
    expect(notes).toContain("- retry logic (#2)");
    expect(notes).not.toMatch(/upstream change|Not a changelog entry/);
    expect(repo.read("CHANGELOG.md")).toContain(upstreamChangelog.slice("# Changelog\n\n".length));
    expect(JSON.parse(repo.read("package.json")).version).toBe("0.14.0");
    expect(JSON.parse(repo.read("package-lock.json"))).toEqual({
      ...repo.lock,
      version: "0.14.0",
      packages: { ...repo.lock.packages, "": { ...repo.lock.packages[""], version: "0.14.0" } },
    });
    expect(repo.read("extensions/version.ts")).toBe(runtime.replace("0.13.0", "0.14.0"));
  });

  it("starts later releases at the last fork tag and honors breaking changes before 1.0", () => {
    const repo = fixture();
    repo.commit("feat: initial change");
    expect(repo.release().tag).toBe("v0.14.0");
    repo.git("add", ".");
    repo.git("commit", "-qm", "chore: release v0.14.0");
    repo.git("tag", "-a", "v0.14.0", "-m", "Fork release");
    repo.commit("fix: change the interface", "BREAKING CHANGE: remove the old option");
    const next = repo.release();
    expect(next.tag).toBe("v1.0.0");
    expect(next.notes).not.toContain("initial change");
  });

  it("leaves files untouched when no merged PR qualifies", () => {
    const repo = fixture();
    repo.commit("docs: improve the guide");
    repo.commit("feat: unmerged change", "", { merged_at: null });
    expect(() => repo.release()).toThrow("No releasable merged PRs");
    expect(repo.git("status", "--porcelain")).toBe("");
    expect(repo.read("CHANGELOG.md")).toBe(upstreamChangelog);
  });

  it("fails before updating any files if the version metadata disagrees", () => {
    const repo = fixture();
    repo.commit("fix: retry logic");
    repo.write("extensions/version.ts", runtime.replace("0.13.0", "0.12.0"));
    repo.git("add", "extensions/version.ts");
    repo.git("commit", "-qm", "test: inconsistent versions");
    expect(() => repo.release()).toThrow("Version metadata does not match 0.13.0");
    expect(repo.git("status", "--porcelain")).toBe("");
    expect(repo.read("CHANGELOG.md")).toBe(upstreamChangelog);
  });
});
