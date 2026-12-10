import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { Card, CardHeader, ExternalLink, PageHeader, SkeletonRows } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { installationOctokit } from "@/lib/github/client";
import { CATALOG_PATH, getDocSources, getOperations } from "@/lib/github/queries";
import { safe } from "@/lib/safe";

export const metadata: Metadata = { title: "Estado del portal" };

type Check = { label: string; state: "ok" | "warn" | "bad"; detail: string };

const NEEDED: Record<string, "read" | "write"> = {
  members: "read",
  metadata: "read",
  contents: "read",
  pull_requests: "read",
  issues: "write",
  actions: "write",
};
const EXTRA_RISKY = ["administration", "workflows", "secrets", "organization_administration"];

export default function StatusPage() {
  return (
    <>
      <PageHeader
        eyebrow="Diagnóstico"
        title="Estado del portal"
        description="Qué está configurado, qué permisos tiene la GitHub App y qué falta para que todo funcione."
      />
      <Suspense fallback={<Card><SkeletonRows rows={8} /></Card>}>
        <Checks />
      </Suspense>
    </>
  );
}

async function Checks() {
  await requireUser();
  const c = config();
  const checks: Check[] = [];
  const set = (label: string, ok: boolean, detail: string, warn = false) =>
    checks.push({ label, state: ok ? "ok" : warn ? "warn" : "bad", detail });

  set("Modo", !c.demo, c.demo ? "Demo: datos de ejemplo, sin login" : "Datos reales de GitHub", true);
  set("GitHub App", c.appConfigured, c.appConfigured ? `App ID ${c.appId}` : "Faltan GITHUB_APP_ID y GITHUB_APP_PRIVATE_KEY");
  if (c.authProvider === "entra") {
    const e = c.entra;
    const missing = [!e.tenantId && "ENTRA_TENANT_ID", !e.clientId && "ENTRA_CLIENT_ID", !e.clientSecret && "ENTRA_CLIENT_SECRET"].filter(Boolean);
    set("Login con Entra ID", missing.length === 0, missing.length ? `Falta ${missing.join(", ")}` : `Tenant ${e.tenantId} · callback ${c.portalUrl}/api/auth/entra/callback`);
  } else {
    set("Login con GitHub", Boolean(c.clientId && c.clientSecret), c.clientId ? (c.clientSecret ? "Client ID y secret listos" : "Falta GITHUB_APP_CLIENT_SECRET") : "Falta GITHUB_APP_CLIENT_ID");
  }
  set("Sesiones", c.sessionSecret.length >= 32, c.sessionSecret.length >= 32 ? "SESSION_SECRET configurado" : "SESSION_SECRET ausente o menor a 32 caracteres");
  set("Webhooks", Boolean(c.webhookSecret), c.webhookSecret ? `Endpoint ${c.portalUrl}/api/webhooks/github` : "Sin GITHUB_WEBHOOK_SECRET: refresco por intervalo (30-60 s)", true);
  set("URL pública", c.portalUrl.startsWith("https://"), `${c.portalUrl} · callback ${c.portalUrl}/api/auth/callback`, true);

  if (c.appConfigured) {
    const inst = await safe(
      (async () => {
        const o = await installationOctokit();
        const { data } = await o.request("GET /installation/repositories", { per_page: 1 });
        const { data: app } = await o.request("GET /orgs/{org}/installation", { org: c.org }).catch(() => ({ data: null }));
        return { repos: data.total_count, permissions: (app?.permissions ?? {}) as Record<string, string> };
      })(),
    );
    if (!inst.ok) {
      set("Instalación en la org", false, inst.error);
    } else {
      set("Instalación en la org", true, `${c.org} · ${inst.data.repos} repositorios visibles`);
      const perms = inst.data.permissions;
      if (Object.keys(perms).length) {
        const missing = Object.entries(NEEDED).filter(([k, lvl]) => !perms[k] || (lvl === "write" && perms[k] !== "write"));
        set(
          "Permisos de la App",
          missing.length === 0,
          missing.length ? `Faltan: ${missing.map(([k, l]) => `${k}:${l}`).join(", ")}` : Object.entries(perms).map(([k, v]) => `${k}:${v}`).join(" · "),
        );
        const risky = EXTRA_RISKY.filter((k) => perms[k]);
        if (risky.length) set("Permisos de más", false, `No se usan y conviene quitarlos: ${risky.join(", ")}`, true);
      }
    }
  }

  const [docs, ops] = await Promise.all([safe(getDocSources()), safe(getOperations())]);
  set("Documentación", docs.ok && docs.data.length > 0, docs.ok ? `${docs.data.length} fuentes, ${docs.data.reduce((a, s) => a + s.files.length, 0)} documentos` : docs.error, true);
  set(
    "Catálogo IssueOps",
    ops.ok && ops.data.length > 0,
    ops.ok
      ? ops.data.length
        ? `${ops.data.length} operaciones · ${ops.data.filter((o) => o.available === false).length} con workflow destino faltante`
        : `Vacío: crea ${CATALOG_PATH} en ${c.opsRepo}`
      : ops.error,
    true,
  );

  const icon = { ok: <CircleCheck className="size-5 text-ok" />, warn: <TriangleAlert className="size-5 text-warn" />, bad: <CircleX className="size-5 text-bad" /> };
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <Card>
        <CardHeader title="Comprobaciones" />
        <ul className="divide-y divide-line">
          {checks.map((ch) => (
            <li key={ch.label} className="flex items-start gap-3 px-5 py-3.5">
              {icon[ch.state]}
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">{ch.label}</p>
                <p className="break-words text-xs text-fg-muted">{ch.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="h-fit p-5 text-sm text-fg-muted">
        <p className="mb-3 font-semibold text-fg">Versión desplegada</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          <dt className="text-fg-subtle">Versión</dt><dd className="font-mono text-fg">{c.version}</dd>
          <dt className="text-fg-subtle">Ambiente</dt><dd className="font-mono text-fg">{c.environment}</dd>
          <dt className="text-fg-subtle">Organización</dt><dd className="font-mono text-fg">{c.org}</dd>
          <dt className="text-fg-subtle">Repo IssueOps</dt><dd className="font-mono text-fg">{c.opsRepo}</dd>
          <dt className="text-fg-subtle">Stale</dt><dd className="font-mono text-fg">{c.staleDays} días</dd>
        </dl>
        <ExternalLink href="/api/health" className="mt-4 inline-block text-xs text-aqua-300 hover:underline">/api/health</ExternalLink>
      </Card>
    </div>
  );
}
