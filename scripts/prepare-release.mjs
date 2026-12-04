import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const firstForkReleaseBase = "1fa589c0281352dd0a60ffcbc23d89e866b9568f";
const stableTag = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const priority = { major: 0, minor: 1, patch: 2 };

function mergedPullRequests(repository, sha) {
  const pages = execFileSync(
    "gh",
    ["api", "--paginate", "--slurp", `repos/${repository}/commits/${sha}/pulls`],
    { encoding: "utf8" },
  );
  return JSON.parse(pages).flat();
}

function releaseChange(pr) {
  const title = /^(?<type>[a-z]+)(?:\([^\r\n)]+\))?(?<breaking>!)?:\s+(?<subject>.+)$/.exec(
    pr.title,
  );
  if (!title) return null;
  const { type, breaking, subject } = title.groups;
  const body = pr.body ?? "";
  const bump =
    breaking || /^BREAKING[ -]CHANGE:\s*\S/m.test(body)
      ? priority.major
      : type === "feat"
        ? priority.minor
        : type === "fix"
          ? priority.patch
          : null;
  if (bump === null) return null;

  const section = /^##[ \t]+What Changed[ \t]*\r?\n([\s\S]*?)(?=^##[ \t]+|(?![\s\S]))/im.exec(
    body,
  )?.[1];
  const bullets = Array.from(section?.matchAll(/^-\s+([^\r\n]+)$/gm) ?? [], (match) =>
    match[1].trim(),
  );
  return {
    bump,
    entries: (bullets.length ? bullets : [subject]).map((entry) => `${entry} (#${pr.number})`),
  };
}

export function prepareRelease({
  root = process.cwd(),
  firstReleaseBase = firstForkReleaseBase,
  repository = process.env.GITHUB_REPOSITORY,
  defaultBranch = process.env.DEFAULT_BRANCH,
  date = new Date().toISOString().slice(0, 10),
  lookup = (sha) => mergedPullRequests(repository, sha),
} = {}) {
  if (!repository || !defaultBranch)
    throw new Error("Expected a GitHub repository and default branch");
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  if (git("status", "--porcelain"))
    throw new Error("Release preparation requires a clean worktree");

  const ancestors = git("rev-list", "--first-parent", "HEAD").split("\n");
  const firstBase = ancestors.indexOf(firstReleaseBase);
  if (firstBase < 0)
    throw new Error("The fork release baseline isn't on the default branch history");
  const forkCommits = ancestors.slice(0, firstBase);
  const tags = git("tag", "--list", "v*", "--merged", "HEAD", "--sort=-version:refname");
  const baseTag = tags
    .split("\n")
    .find(
      (tag) => stableTag.test(tag) && forkCommits.includes(git("rev-parse", `${tag}^{commit}`)),
    );
  const base = baseTag ? git("rev-parse", `${baseTag}^{commit}`) : firstReleaseBase;
  const read = (path) => readFileSync(resolve(root, path), "utf8");
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  const basePackage = JSON.parse(git("show", `${base}:package.json`));
  const runtime = read("extensions/version.ts");
  const versionLine = `export const PI_HINDSIGHT_VERSION = "${pkg.version}";`;
  const changelog = read("CHANGELOG.md");
  const current = stableTag.exec(`v${pkg.version}`);
  if (
    !current ||
    basePackage.version !== pkg.version ||
    basePackage.name !== pkg.name ||
    (baseTag && baseTag !== `v${pkg.version}`) ||
    lock.version !== pkg.version ||
    lock.packages?.[""]?.version !== pkg.version ||
    !runtime.split("\n").includes(versionLine)
  ) {
    throw new Error(`Version metadata does not match ${baseTag?.slice(1) ?? basePackage.version}`);
  }
  const changelogHeader = "# Changelog\n\n";
  if (!changelog.startsWith(changelogHeader)) throw new Error("Missing changelog header");

  const changes = [];
  for (const sha of ancestors.slice(0, ancestors.indexOf(base)).reverse()) {
    for (const pr of lookup(sha)) {
      if (
        !pr.merged_at ||
        pr.merge_commit_sha !== sha ||
        pr.base?.ref !== defaultBranch ||
        pr.base?.repo?.full_name !== repository
      )
        continue;
      const change = releaseChange(pr);
      if (change) changes.push(change);
    }
  }
  if (!changes.length) throw new Error("No releasable merged PRs after the release baseline");

  const bump = Math.min(...changes.map((change) => change.bump));
  const parts = current.slice(1).map(Number);
  parts[bump]++;
  parts.fill(0, bump + 1);
  const version = parts.join(".");
  const tag = `v${version}`;
  if (git("tag", "--list", tag) || changelog.includes(`\n## [${version}]`)) {
    throw new Error(`Release already exists: ${tag}`);
  }
  const notes = `## [${version}] - ${date}\n\n${changes.flatMap(({ entries }) => entries.map((entry) => `- ${entry}`)).join("\n")}\n`;

  pkg.version = lock.version = lock.packages[""].version = version;
  const write = (path, content) => writeFileSync(resolve(root, path), content);
  write("package.json", `${JSON.stringify(pkg, null, 2)}\n`);
  write("package-lock.json", `${JSON.stringify(lock, null, 2)}\n`);
  write(
    "extensions/version.ts",
    runtime.replace(versionLine, `export const PI_HINDSIGHT_VERSION = "${version}";`),
  );
  write("CHANGELOG.md", `${changelogHeader}${notes}\n${changelog.slice(changelogHeader.length)}`);
  return { tag, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const notesFile = process.argv[2];
  if (!notesFile || !process.env.GITHUB_OUTPUT)
    throw new Error("Provide a notes file and GITHUB_OUTPUT");
  const { tag, notes } = prepareRelease();
  writeFileSync(notesFile, notes);
  appendFileSync(process.env.GITHUB_OUTPUT, `tag=${tag}\n`);
}
