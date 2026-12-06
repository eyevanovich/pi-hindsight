import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const release = readFileSync(".github/workflows/release.yml", "utf8");
const publish = readFileSync(".github/workflows/publish.yml", "utf8");

describe("release workflows", () => {
  it("only prepares a release on manual dispatch and uses a scoped App for the atomic push", () => {
    expect(release).toContain("on:\n  workflow_dispatch:\n");
    expect(release).toContain('GITHUB_REF_NAME" != "$DEFAULT_BRANCH"');
    expect(release).toContain("permission-contents: write");
    expect(release).toContain("push --atomic");
    expect(release).toContain('gh release create "$RELEASE_TAG" --verify-tag');
    expect(release).toContain('gh workflow run publish.yml --ref "$RELEASE_TAG" -f publish=false');
    expect(release).not.toMatch(/id-token: write|npm publish|pull-requests: write/);
  });

  it("publishes manual runs by default after verifying an existing release tag", () => {
    expect(publish).toContain("os: [ubuntu-latest, macos-latest, windows-latest]");
    expect(publish).toContain("type: boolean\n        default: true");
    expect(publish).toContain("needs: verify");
    expect(publish).toContain(
      "github.event_name == 'workflow_dispatch' && github.ref_type == 'tag' && inputs.publish",
    );
    expect(publish).toContain('gh release view "$GITHUB_REF_NAME"');
    expect(publish).toContain("npm run pack:verify");
    expect(publish).toContain('npm view "$name@$version" version');
    const [verification, publisher] = publish.split("\n  publish:\n");
    expect(verification).toContain("npm ci --engine-strict");
    expect(verification).not.toContain("id-token: write");
    expect(publisher).toContain("id-token: write");
    expect(publisher).not.toContain("npm ci");
    expect(publisher).toContain("npm publish --ignore-scripts --provenance --access public");
  });
});
