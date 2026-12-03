import "server-only";
import { App, type Octokit } from "octokit";
import { config } from "@/lib/config";

let app: App | undefined;
let installationId: number | undefined;

function getApp() {
  const c = config();
  if (!c.appConfigured) {
    throw new Error(
      "GitHub App no configurada: define GITHUB_APP_ID y GITHUB_APP_PRIVATE_KEY (o PORTAL_DEMO=1 en local).",
    );
  }
  app ??= new App({ appId: c.appId, privateKey: c.privateKey });
  return app;
}

/**
 * Octokit authenticated as the App's installation on the org.
 * Tokens are short lived (1 h) and cached and refreshed by octokit itself.
 * This never leaves the server.
 */
export async function installationOctokit(): Promise<Octokit> {
  const c = config();
  const a = getApp();
  if (!installationId) {
    installationId =
      c.installationId ??
      (await a.octokit.request("GET /orgs/{org}/installation", { org: c.org })).data.id;
  }
  return a.getInstallationOctokit(installationId);
}

/** Verifies a webhook delivery signature (X-Hub-Signature-256). */
export async function verifyWebhook(payload: string, signature: string | null) {
  const secret = config().webhookSecret;
  if (!secret || !signature?.startsWith("sha256=")) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
  const expected = "sha256=" + Buffer.from(mac).toString("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && (await import("node:crypto")).timingSafeEqual(a, b);
}
