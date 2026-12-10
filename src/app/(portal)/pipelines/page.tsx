import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GitPullRequest, History, Rocket, ShieldCheck, Workflow } from "lucide-react";
import { DataError } from "@/components/data-error";
import { RunBadge } from "@/components/status-icons";
import { Badge, Card, CardHeader, EmptyState, ExternalLink, PageHeader, SkeletonGrid, linkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getOperations, getPipelines } from "@/lib/github/queries";
import type { AppPipeline, EnvName, Operation } from "@/lib/github/types";
import { repoField } from "@/lib/issueops";
import { ENVS } from "@/lib/pipelines";
import { safe } from "@/lib/safe";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Pipelines" };

const ENV_DOT: Record<EnvName, string> = { dev: "bg-ok", qa: "bg-warn", prod: "bg-bad" };

export default function PipelinesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Release train"
        title="Pipelines"
        description="Qué versión tiene cada ambiente y los últimos trenes y re-despliegues. Desplegar abre una solicitud IssueOps con la app y el ambiente ya elegidos."
      />
      <Suspense fallback={<SkeletonGrid cards={3} className="xl:grid-cols-1" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await requireUser();
  const { org } = config();
  const [pipes, ops] = await Promise.all([safe(getPipelines()), safe(getOperations())]);
  if (!pipes.ok) return <DataError error={pipes.error} hint={pipes.hint} />;
  const op = ops.ok ? ops.data.find((o) => o.workflow === "deploy-version.yml") : undefined;
  if (!pipes.data.length) {
    return (
      <Card>
        <EmptyState icon={<Workflow className="size-5" />} title="No hay apps para mostrar">
          Las apps salen de la operación que ejecuta <code>deploy-version.yml</code> en el catálogo de IssueOps (campo <code>repos</code>).
        </EmptyState>
      </Card>
    );
  }
  return (
    <div className="space-y-6">
      {pipes.data.map((app) => (
        <AppCard key={app.repo} app={app} org={org} op={op} />
      ))}
    </div>
  );
}

function deployHref(op: Operation | undefined, repo: string, env: EnvName) {
  if (!op || op.available === false || op.missingIn?.includes(repo)) return null;
  const q = new URLSearchParams({ environment: env });
  const field = repoField(op);
  if (field) q.set(field, repo);
  return `/ops/new/${op.id}?${q}`;
}

function AppCard({ app, org, op }: { app: AppPipeline; org: string; op: Operation | undefined }) {
  const gated = (env: EnvName) => op?.approval_required_for?.includes(env) ?? Boolean(op?.approvers);
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={app.repo}
        icon={<Rocket className="size-4" />}
        action={
          <ExternalLink href={`https://github.com/${org}/${app.repo}/actions`} className="text-xs text-fg-muted hover:text-aqua-300">
            Actions ↗
          </ExternalLink>
        }
      />
      <div className="grid gap-px bg-line sm:grid-cols-3">
        {ENVS.map((env) => {
          const s = app.environments[env];
          const href = deployHref(op, app.repo, env);
          return (
            <div key={env} className="flex flex-col gap-3 bg-surface-2 p-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-fg">
                  <span className={cn("size-2 rounded-full", ENV_DOT[env])} />
                  {env}
                </span>
                {gated(env) && <ShieldCheck aria-label="Requiere /approve" className="size-4 text-fg-subtle" />}
              </div>
              {s.deployed ? (
                <div>
                  <ExternalLink href={s.deployed.url} className="font-mono text-2xl font-semibold text-fg hover:text-aqua-200">
                    {s.deployed.version}
                  </ExternalLink>
                  <p className="mt-1 text-xs text-fg-subtle">
                    {s.deployed.kind === "train" ? "tren" : "re-despliegue"} · {timeAgo(s.deployed.at)}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-fg-subtle">Sin despliegues recientes</p>
              )}
              {s.inFlight && (
                <ExternalLink href={s.inFlight.url} className="w-fit">
                  <RunBadge status={s.inFlight.status} conclusion={null} />
                  {s.inFlight.version && <span className="ml-2 font-mono text-xs text-fg-muted">{s.inFlight.version}</span>}
                </ExternalLink>
              )}
              <div className="mt-auto pt-1">
                {href ? (
                  <Link href={href} className={cn(linkButton.ghost, "w-full py-1.5 text-xs")}>
                    <Rocket className="size-3.5" /> Desplegar en {env}
                  </Link>
                ) : (
                  <span
                    title={`Falta deploy-version.yml en ${app.repo} o la operación no está en el catálogo`}
                    className={cn(linkButton.ghost, "w-full cursor-not-allowed py-1.5 text-xs opacity-50")}
                  >
                    <Rocket className="size-3.5" /> Desplegar en {env}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {app.runs.length ? (
        <ul className="divide-y divide-line">
          {app.runs.slice(0, 6).map((r) => (
            <li key={r.id}>
              <ExternalLink href={r.url} className="flex flex-col gap-2 px-5 py-3 transition hover:bg-aqua-400/[0.03] sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {r.kind === "train" ? (
                    <GitPullRequest aria-label="Tren" className="size-4 shrink-0 text-aqua-400" />
                  ) : (
                    <History aria-label="Re-despliegue" className="size-4 shrink-0 text-violet" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm text-fg">{r.title}</p>
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      {r.kind === "train" ? "tren" : "re-despliegue"}
                      {r.actor && <> · @{r.actor}</>} · {timeAgo(r.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {r.version && <Badge>{r.version}</Badge>}
                  <RunBadge status={r.status} conclusion={r.conclusion} />
                </div>
              </ExternalLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-fg-subtle">Sin ejecuciones de deployment.yml ni deploy-version.yml.</p>
      )}
    </Card>
  );
}
