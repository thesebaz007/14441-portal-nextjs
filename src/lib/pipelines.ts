import type { EnvName, EnvState, PipelineRun } from "./github/types";

/* Pure helpers for the Pipelines page (tested in pipelines.test.ts). */

export const ENVS: EnvName[] = ["dev", "qa", "prod"];

/** vX.Y.Z of a run: from release/vX.Y.Z, or from the redeploy run name "deploy vX.Y.Z → qa". */
export function runVersion(branch: string | null | undefined, title: string | null | undefined): string | null {
  const fromBranch = branch?.match(/^release\/v?(\d+\.\d+\.\d+)$/);
  if (fromBranch) return `v${fromBranch[1]}`;
  const fromTitle = title?.match(/\bv(\d+\.\d+\.\d+)\b/);
  return fromTitle ? `v${fromTitle[1]}` : null;
}

/** The deploy job of an environment, as GitHub names nested reusable jobs: "deploy / qa / deploy". */
export function envJob(run: PipelineRun, env: EnvName) {
  return run.jobs.find((j) => new RegExp(`(^|/ )${env} / deploy$`).test(j.name));
}

/** Per environment: the last successful deploy and a newer one still in flight. Runs newest first. */
export function environmentVersions(runs: PipelineRun[]): Record<EnvName, EnvState> {
  const out = {} as Record<EnvName, EnvState>;
  for (const env of ENVS) {
    let deployed: EnvState["deployed"] = null;
    let inFlight: EnvState["inFlight"] = null;
    for (const run of runs) {
      const job = envJob(run, env);
      if (!job) continue;
      if (job.status !== "completed") {
        if (!deployed && !inFlight) inFlight = { version: run.version, status: job.status, url: run.url };
        continue;
      }
      if (job.conclusion === "success" && run.version) {
        deployed = { version: run.version, at: job.completedAt ?? run.createdAt, url: run.url, kind: run.kind };
        break;
      }
    }
    out[env] = { deployed, inFlight };
  }
  return out;
}
