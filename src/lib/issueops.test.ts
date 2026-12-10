import { test } from "node:test";
import assert from "node:assert/strict";
import { needsApproval, parsePayload, resolveTarget, targetRepos, validateInputs } from "./issueops.ts";
import type { Operation } from "./github/types.ts";

const op: Operation = {
  id: "deploy-version",
  title: "Desplegar versión",
  description: "",
  repo: "api",
  workflow: "deploy-version.yml",
  environments: ["dev", "qa", "prod"],
  approvers: "platform-approvers",
  approval_required_for: ["qa", "prod"],
  fields: [
    { id: "environment", label: "Ambiente", type: "environment", required: true },
    { id: "version", label: "Versión", type: "text", required: true, pattern: String.raw`^v\d+\.\d+\.\d+$` },
  ],
};

test("parses the payload block written by the portal", () => {
  const body = 'texto\n\n```json issueops\n{"operation":"deploy-version","requested_by":"ana","inputs":{"environment":"qa"}}\n```\n';
  assert.deepEqual(parsePayload(body), { operation: "deploy-version", requested_by: "ana", inputs: { environment: "qa" } });
});

test("rejects missing, broken or malformed payloads", () => {
  assert.equal(parsePayload("sin bloque"), null);
  assert.equal(parsePayload("```json issueops\n{roto\n```"), null);
  assert.equal(parsePayload('```json issueops\n{"operation":1,"inputs":{}}\n```'), null);
  assert.equal(parsePayload('```json issueops\n{"operation":"x","inputs":[]}\n```'), null);
});

test("validates required fields, environments and patterns", () => {
  assert.deepEqual(validateInputs(op, { environment: "qa", version: "v1.2.3" }), {});
  assert.equal(validateInputs(op, { environment: "", version: "v1.2.3" }).environment, "Obligatorio");
  assert.equal(validateInputs(op, { environment: "staging", version: "v1.2.3" }).environment, "Ambiente no permitido");
  assert.match(validateInputs(op, { environment: "qa", version: "1.2.3; rm -rf /" }).version, /Formato/);
});

test("approval only for the gated environments", () => {
  assert.equal(needsApproval(op, { environment: "dev" }), false);
  assert.equal(needsApproval(op, { environment: "prod" }), true);
  assert.equal(needsApproval({ ...op, approval_required_for: undefined }, { environment: "dev" }), true);
  assert.equal(needsApproval({ ...op, approvers: undefined, approval_required_for: undefined }, {}), false);
});

const multi: Operation = {
  ...op,
  repo: undefined,
  repos: ["api", "front"],
  fields: [{ id: "app", label: "App", type: "repo", required: true }, ...op.fields],
};

test("with repos, the target comes from the repo field and is not sent to the workflow", () => {
  assert.deepEqual(targetRepos(multi), ["api", "front"]);
  assert.deepEqual(resolveTarget(multi, { app: "front", environment: "qa", version: "v1.0.0" }), {
    repo: "front",
    inputs: { environment: "qa", version: "v1.0.0" },
  });
  assert.equal(resolveTarget(multi, { app: "otro", environment: "qa" }), null);
  assert.equal(validateInputs(multi, { app: "otro", environment: "qa", version: "v1.0.0" }).app, "Repositorio no permitido");
});

test("without repos, the fixed repo is the target and empty inputs are dropped", () => {
  assert.deepEqual(targetRepos(op), ["api"]);
  assert.deepEqual(resolveTarget(op, { environment: "dev", version: "v1.0.0", extra: "" }), {
    repo: "api",
    inputs: { environment: "dev", version: "v1.0.0" },
  });
});
