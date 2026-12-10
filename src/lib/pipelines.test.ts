import { test } from "node:test";
import assert from "node:assert/strict";
import { environmentVersions, runVersion } from "./pipelines.ts";
import type { PipelineJob, PipelineRun } from "./github/types.ts";

const job = (env: string, status: string, conclusion: string | null): PipelineJob => ({
  name: `deploy / ${env} / deploy`,
  status,
  conclusion,
  completedAt: status === "completed" ? "2026-12-08T10:00:00Z" : null,
});
const run = (id: number, version: string | null, jobs: PipelineJob[], kind: PipelineRun["kind"] = "train"): PipelineRun => ({
  id,
  kind,
  title: "",
  branch: null,
  version,
  status: "completed",
  conclusion: "success",
  actor: null,
  url: `https://example/runs/${id}`,
  createdAt: "2026-12-08T09:00:00Z",
  jobs,
});

test("version from the release branch or the redeploy run name", () => {
  assert.equal(runVersion("release/v0.3.0", "Release v0.3.0"), "v0.3.0");
  assert.equal(runVersion("release/1.2.3", ""), "v1.2.3");
  assert.equal(runVersion("main", "deploy v0.2.0 → qa"), "v0.2.0");
  assert.equal(runVersion("feat/x", "fix: retry"), null);
});

test("each environment keeps its last successful deploy, newest first", () => {
  const envs = environmentVersions([
    run(3, "v0.2.0", [job("qa", "completed", "success")], "redeploy"),
    run(2, "v0.3.0", [job("dev", "completed", "success"), job("qa", "completed", "failure")]),
    run(1, "v0.1.0", [job("dev", "completed", "success"), job("qa", "completed", "success"), job("prod", "completed", "success")]),
  ]);
  assert.equal(envs.dev.deployed?.version, "v0.3.0");
  assert.equal(envs.qa.deployed?.version, "v0.2.0");
  assert.equal(envs.qa.deployed?.kind, "redeploy");
  assert.equal(envs.prod.deployed?.version, "v0.1.0");
  assert.equal(envs.prod.inFlight, null);
});

test("a deploy waiting for approval shows as in flight on top of the deployed version", () => {
  const envs = environmentVersions([
    run(2, "v0.3.0", [job("prod", "waiting", null)]),
    run(1, "v0.2.0", [job("prod", "completed", "success")]),
  ]);
  assert.deepEqual(envs.prod.inFlight, { version: "v0.3.0", status: "waiting", url: "https://example/runs/2" });
  assert.equal(envs.prod.deployed?.version, "v0.2.0");
});

test("other jobs and skipped deploys do not count", () => {
  const envs = environmentVersions([
    run(1, "v1.0.0", [
      { name: "ci / build", status: "completed", conclusion: "success", completedAt: null },
      job("dev", "completed", "skipped"),
    ]),
  ]);
  assert.equal(envs.dev.deployed, null);
  assert.equal(envs.qa.deployed, null);
});
