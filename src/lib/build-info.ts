import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type BuildInfo = {
  version: string;
  commit: string | null;
  builtAt: string | null;
  environment: string;
};

/** version.json is written next to server.js by the CI package step. */
export function readBuildInfo(
  dir: string = process.cwd(),
  env: NodeJS.ProcessEnv = process.env,
): BuildInfo {
  const environment = env.APP_ENVIRONMENT ?? env.NODE_ENV ?? "local";
  const file = join(dir, "version.json");
  if (!existsSync(file)) {
    return { version: env.APP_VERSION ?? "0.0.0-local", commit: null, builtAt: null, environment };
  }
  const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);
  return {
    version: str(raw.version) ?? "0.0.0",
    commit: str(raw.commit),
    builtAt: str(raw.builtAt),
    environment,
  };
}

export const STAGES = ["ci", "dev", "qa", "prod"] as const;
export type Stage = (typeof STAGES)[number];

/** Which pipeline stages this environment has already passed through. */
export function stagesReached(environment: string): Stage[] {
  const idx = STAGES.indexOf(environment.toLowerCase() as Stage);
  return idx < 0 ? ["ci"] : STAGES.slice(0, idx + 1);
}
