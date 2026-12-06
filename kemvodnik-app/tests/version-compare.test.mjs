import assert from "node:assert/strict";
import test from "node:test";

import {
  compareVersions,
  isPrereleaseVersion,
} from "../src/utils/versionCompare.ts";

test("compareVersions orders stable and SemVer pre-release tags accurately", () => {
  // Stable vs stable
  assert.ok(compareVersions("1.3.0", "1.2.0") > 0);
  assert.ok(compareVersions("1.2.0", "1.3.0") < 0);
  assert.equal(compareVersions("v1.2.0", "1.2.0"), 0);

  // Beta vs beta (numeric comparison: beta.10 > beta.2 > beta.1)
  assert.ok(compareVersions("1.3.0-beta.2", "1.3.0-beta.1") > 0);
  assert.ok(compareVersions("1.3.0-beta.1", "1.3.0-beta.2") < 0);
  assert.ok(compareVersions("1.3.0-beta.10", "1.3.0-beta.2") > 0);
  assert.equal(compareVersions("v1.3.0-beta.2", "1.3.0-beta.2"), 0);

  // Final stable release is always newer than any pre-release of the same version
  assert.ok(compareVersions("1.3.0", "1.3.0-beta.2") > 0);
  assert.ok(compareVersions("1.3.0-beta.2", "1.3.0") < 0);
  assert.ok(compareVersions("1.3.0-beta.1", "1.2.0") > 0);
});

test("isPrereleaseVersion detects beta / rc tags without false positives", () => {
  assert.equal(isPrereleaseVersion("1.3.0-beta.1"), true);
  assert.equal(isPrereleaseVersion("v1.3.0-rc.1"), true);
  assert.equal(isPrereleaseVersion("1.3.0"), false);
  assert.equal(isPrereleaseVersion("v1.2.0"), false);
});
