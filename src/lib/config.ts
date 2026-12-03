import "server-only";
import { readFileSync } from "node:fs";
import { readBuildInfo } from "@/lib/build-info";

function num(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

let keyCache: { file: string; pem: string } | undefined;

/** PEM from the variable itself, or from a file path (handy for local dev). */
function loadKey(inline: string | undefined, file: string | undefined) {
  if (inline) return inline.replace(/\\n/g, "\n");
  if (!file) return "";
  if (keyCache?.file !== file) {
    try {
      keyCache = { file, pem: readFileSync(file, "utf8") };
    } catch {
      return "";
    }
  }
  return keyCache.pem;
}

let build: ReturnType<typeof readBuildInfo> | undefined;
function buildInfo() {
  build ??= readBuildInfo();
  return build;
}

/** Client secret from the variable, or (local dev) from a one-line file. */
function loadSecret(inline: string | undefined, file: string | undefined) {
  if (inline) return inline.trim();
  if (!file) return "";
  try {
    return readFileSync(file, "utf8").trim();
  } catch {
    return "";
  }
}

/** Runtime settings. Read on each call so one build serves every environment. */
export function config() {
  const env = process.env;
  const privateKey = loadKey(env.GITHUB_APP_PRIVATE_KEY, env.GITHUB_APP_PRIVATE_KEY_FILE);
  const appConfigured = Boolean(env.GITHUB_APP_ID && privateKey);
  return {
    org: env.GITHUB_ORG ?? "thesebaz007",
    appId: env.GITHUB_APP_ID ?? "",
    privateKey,
    installationId: env.GITHUB_APP_INSTALLATION_ID
      ? Number(env.GITHUB_APP_INSTALLATION_ID)
      : undefined,
    clientId: env.GITHUB_APP_CLIENT_ID ?? "",
    clientSecret: loadSecret(env.GITHUB_APP_CLIENT_SECRET, env.GITHUB_APP_CLIENT_SECRET_FILE),
    webhookSecret: env.GITHUB_WEBHOOK_SECRET ?? "",
    // Who signs people in: GitHub OAuth (default) or Microsoft Entra ID (OIDC).
    authProvider: (env.AUTH_PROVIDER === "entra" ? "entra" : "github") as "entra" | "github",
    entra: {
      tenantId: env.ENTRA_TENANT_ID ?? "",
      clientId: env.ENTRA_CLIENT_ID ?? "",
      clientSecret: loadSecret(env.ENTRA_CLIENT_SECRET, env.ENTRA_CLIENT_SECRET_FILE),
    },
    portalUrl: (env.PORTAL_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    sessionSecret: env.SESSION_SECRET ?? "",
    opsRepo: env.OPS_REPO ?? "14441-portal-nextjs",
    docsTopic: env.DOCS_TOPIC ?? "docs",
    wikiRepo: env.WIKI_REPO ?? "14441-wiki",
    staleDays: num(env.STALE_DAYS, 30),
    // Demo mode is opt-in and refused when a real App is configured.
    demo: env.PORTAL_DEMO === "1" && !appConfigured,
    appConfigured,
    timeZone: env.PORTAL_TIMEZONE ?? "America/Bogota",
    version: buildInfo().version,
    environment: env.APP_ENVIRONMENT ?? "local",
  };
}

export type PortalConfig = ReturnType<typeof config>;
