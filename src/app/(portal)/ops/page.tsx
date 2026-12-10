import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheck, Clock, Inbox, MessageSquare, ShieldCheck, TriangleAlert, XCircle, Zap } from "lucide-react";
import { DataError } from "@/components/data-error";
import { OpIcon } from "@/components/op-icon";
import { Badge, Card, CardHeader, EmptyState, ExternalLink, PageHeader, SkeletonGrid, SkeletonRows, type Tone } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { CATALOG_PATH, getOperations, getOpsRequests } from "@/lib/github/queries";
import type { OpsRequest } from "@/lib/github/types";
import { safe } from "@/lib/safe";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Operaciones" };

export default function OpsPage(props: PageProps<"/ops">) {
  return (
    <>
      <PageHeader
        eyebrow="IssueOps"
        title="Operaciones"
        description="Pide despliegues e integraciones desde aquí. Cada solicitud es un issue auditable que un workflow valida, aprueba y ejecuta."
      />
      <Suspense fallback={null}>
        <Created searchParams={props.searchParams} />
      </Suspense>
      <Suspense fallback={<SkeletonGrid cards={3} />}>
        <Catalog />
      </Suspense>
      <Card className="mt-8">
        <CardHeader title="Solicitudes recientes" icon={<Inbox className="size-4" />} />
        <Suspense fallback={<SkeletonRows rows={5} />}>
          <Requests />
        </Suspense>
      </Card>
    </>
  );
}

async function Created({ searchParams }: { searchParams: PageProps<"/ops">["searchParams"] }) {
  await requireUser();
  const { created } = await searchParams;
  if (typeof created !== "string") return null;
  const { org, opsRepo } = config();
  return (
    <div className="mb-6 flex items-center gap-3 rounded-2xl bg-ok/10 px-5 py-4 text-sm text-ok ring-1 ring-ok/30 animate-fade-up">
      <CircleCheck className="size-5" />
      <span>
        Solicitud creada.{" "}
        <ExternalLink href={`https://github.com/${org}/${opsRepo}/issues/${created}`} className="font-medium underline">
          Ver issue #{created}
        </ExternalLink>
      </span>
    </div>
  );
}

async function Catalog() {
  await requireUser();
  const { org, opsRepo } = config();
  const res = await safe(getOperations());
  if (!res.ok) return <DataError error={res.error} hint={res.hint} />;
  if (!res.data.length) {
    return (
      <Card>
        <EmptyState icon={<Zap className="size-5" />} title="El catálogo de operaciones está vacío">
          Define operaciones en <code>{CATALOG_PATH}</code> del repo{" "}
          <ExternalLink className="text-aqua-300" href={`https://github.com/${org}/${opsRepo}`}>{opsRepo}</ExternalLink>.
        </EmptyState>
      </Card>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {res.data.map((op) => {
        const card = (
          <Card className="group relative flex h-full flex-col overflow-hidden p-5 transition group-hover:shadow-glow">
            <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-aqua-400/10 blur-3xl transition group-hover:bg-aqua-400/20" />
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-aqua-400/25 to-teal-glow/10 text-aqua-200 ring-1 ring-aqua-400/30">
                <OpIcon name={op.icon} className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-fg group-hover:text-aqua-200">{op.title}</p>
                <p className="mt-0.5 truncate font-mono text-xs text-fg-subtle">
                  {op.repos?.length ? `${op.repos.length} apps` : op.repo} · {op.workflow}
                </p>
              </div>
            </div>
            <p className="mt-3 flex-1 text-sm text-fg-muted">{op.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {op.environments?.map((e) => (
                <Badge key={e} tone={e === "prod" ? "bad" : e === "qa" ? "warn" : "ok"}>{e}</Badge>
              ))}
              {op.approvers && (
                <Badge tone="violet"><ShieldCheck className="size-3" />@{op.approvers}</Badge>
              )}
              {op.available === false ? (
                <Badge tone="bad"><TriangleAlert className="size-3" />Falta {op.workflow}</Badge>
              ) : (
                op.missingIn?.length ? (
                  <span title={`Falta ${op.workflow} en: ${op.missingIn.join(", ")}`}>
                    <Badge tone="warn"><TriangleAlert className="size-3" />Falta en {op.missingIn.length}</Badge>
                  </span>
                ) : null
              )}
            </div>
          </Card>
        );
        return op.available === false ? (
          <div key={op.id} title="El workflow destino no existe todavía" className="cursor-not-allowed opacity-60">{card}</div>
        ) : (
          <Link key={op.id} href={`/ops/new/${op.id}`} className="group block rounded-2xl transition hover:-translate-y-0.5">
            {card}
          </Link>
        );
      })}
    </div>
  );
}

const STATUS: Record<OpsRequest["status"], { label: string; tone: Tone; icon: React.ReactNode }> = {
  new: { label: "Validando", tone: "info", icon: <Clock className="size-3" /> },
  pending: { label: "Esperando aprobación", tone: "warn", icon: <ShieldCheck className="size-3" /> },
  approved: { label: "Aprobado", tone: "aqua", icon: <CircleCheck className="size-3" /> },
  dispatched: { label: "Ejecutado", tone: "ok", icon: <CircleCheck className="size-3" /> },
  rejected: { label: "Rechazado", tone: "bad", icon: <XCircle className="size-3" /> },
  failed: { label: "Falló", tone: "bad", icon: <TriangleAlert className="size-3" /> },
};

async function Requests() {
  await requireUser();
  const res = await safe(getOpsRequests());
  if (!res.ok) return <div className="p-5"><DataError error={res.error} hint={res.hint} /></div>;
  if (!res.data.length) return <EmptyState icon={<Inbox className="size-5" />} title="Todavía no hay solicitudes" />;
  return (
    <ul className="divide-y divide-line">
      {res.data.map((r) => {
        const s = STATUS[r.status];
        return (
          <li key={r.number}>
            <ExternalLink href={r.url} className="flex flex-col gap-2 px-5 py-3.5 transition hover:bg-aqua-400/[0.03] sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{r.title.replace(/^\[IssueOps\]\s*/, "")}</p>
                <p className="mt-1 text-xs text-fg-subtle">
                  #{r.number} · {r.requester ? `@${r.requester}` : "—"} · {timeAgo(r.createdAt)}
                  {r.comments > 0 && <> · <MessageSquare className="inline size-3" /> {r.comments}</>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {r.environment && <Badge tone={r.environment === "prod" ? "bad" : r.environment === "qa" ? "warn" : "ok"}>{r.environment}</Badge>}
                <Badge tone={s.tone}>{s.icon}{s.label}</Badge>
              </div>
            </ExternalLink>
          </li>
        );
      })}
    </ul>
  );
}
