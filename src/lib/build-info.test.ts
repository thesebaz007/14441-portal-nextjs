import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readBuildInfo, stagesReached } from "./build-info.ts";

test("falls back to a local version when version.json is missing", () => {
  const dir = mkdtempSync(join(tmpdir(), "bi-"));
  const info = readBuildInfo(dir, { APP_ENVIRONMENT: "dev" } as unknown as NodeJS.ProcessEnv);
  assert.equal(info.version, "0.0.0-local");
  assert.equal(info.environment, "dev");
});

test("reads version.json written by CI", () => {
  const dir = mkdtempSync(join(tmpdir(), "bi-"));
  writeFileSync(join(dir, "version.json"), JSON.stringify({ version: "1.2.3", commit: "abc", builtAt: "2026-01-01T00:00:00Z" }));
  const info = readBuildInfo(dir, { APP_ENVIRONMENT: "qa" } as unknown as NodeJS.ProcessEnv);
  assert.deepEqual(info, { version: "1.2.3", commit: "abc", builtAt: "2026-01-01T00:00:00Z", environment: "qa" });
});

test("stages reached follow the train order", () => {
  assert.deepEqual(stagesReached("qa"), ["ci", "dev", "qa"]);
  assert.deepEqual(stagesReached("PROD"), ["ci", "dev", "qa", "prod"]);
  assert.deepEqual(stagesReached("local"), ["ci"]);
});
