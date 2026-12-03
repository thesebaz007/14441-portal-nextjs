import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeft, GitPullRequest, MessageSquare } from "lucide-react";
import { Chips, withParam } from "@/components/chips";
import { DataError } from "@/components/data-error";
import { FilterInput } from "@/components/filter-input";
import { ChecksIcon, PrIcon, ReviewBadge } from "@/components/status-icons";
import { Avatar, Badge, Card, EmptyState, ExternalLink, PageHeader, SkeletonRows } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getPullRequests } from "@/lib/github/queries";
import type { PullRequest } from "@/lib/github/types";
import { safe } from "@/lib/safe";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Pull requests" };

const FILTERS: Record<string, { label: string; test: (p: PullRequest) => boolean }> = {
  review: { label: "Esperando review", test: (p) => !p.isDraft && p.reviewDecision === "REVIEW_REQUIRED" },
  failing: { label: "Checks fallando", test: (p) => p.checks === "FAILURE" || p.checks === "ERROR" },
  changes: { label: "Cambios pedidos", test: (p) => p.reviewDecision === "CHANGES_REQUESTED" },
  approved: { label: "Aprobados", test: (p) => p.reviewDecision === "APPROVED" },
  release: { label: "Releases", test: (p) => p.head.startsWith("release/") },
  draft: { label: "Borradores", test: (p) => p.isDraft },
};

export default function PullsPage(props: PageProps<"/pulls">) {
  return (
    <>
      <PageHeader eyebrow="Código" title="Pull requests abiertos" description="Todos los PRs abiertos de la organización con su estado de review y checks." />
      <Suspense fallback={<Card><SkeletonRows rows={8} /></Card>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/pulls">["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const q = str(sp.q)?.toLowerCase() ?? "";
  const f = str(sp.f);
  const repo = str(sp.repo);
  const res = await safe(getPullRequests());
  if (!res.ok) return <DataError error={res.error} hint={res.hint} />;

  const base = res.data.filter(
    (p) =>
      (!repo || p.repo === repo) &&
      (!q || `${p.title} ${p.repo} ${p.author?.login ?? ""} ${p.head}`.toLowerCase().includes(q)),
  );
  const list = f && FILTERS[f] ? base.filter(FILTERS[f].test) : base;
  const current = { q: str(sp.q), f, repo };

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <FilterInput placeholder="Título, repo, autor o rama…" />
          {repo && (
            <a href={withParam("/pulls", current, "repo")} className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-aqua-300 hover:underline">
              <ArrowLeft className="size-3" /> {repo}
            </a>
          )}
        </div>
        <Chips
          items={[
            { label: "Todos", href: withParam("/pulls", current, "f"), active: !f, count: base.length },
            ...Object.entries(FILTERS).map(([key, v]) => ({
              label: v.label,
              href: withParam("/pulls", current, "f", key),
              active: f === key,
              count: base.filter(v.test).length,
            })),
          ]}
        />
      </div>
      <Card>
        {list.length === 0 ? (
          <EmptyState icon={<GitPullRequest className="size-5" />} title="No hay PRs con este filtro" />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((pr) => (
              <li key={pr.id} className="group flex flex-col gap-3 px-5 py-4 transition hover:bg-aqua-400/[0.03] md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="mt-0.5"><PrIcon pr={pr} /></span>
                  <div className="min-w-0">
                    <ExternalLink href={pr.url} className="text-sm font-medium text-fg hover:text-aqua-200">
                      {pr.title}
                    </ExternalLink>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-fg-subtle">
                      <span className="font-mono text-fg-muted">{pr.repo}#{pr.number}</span>
                      <span className="rounded-md bg-surface-3/70 px-1.5 py-0.5 font-mono text-[11px] text-aqua-200">{pr.head}</span>
                      <span>→</span>
                      <span className="rounded-md bg-surface-3/70 px-1.5 py-0.5 font-mono text-[11px]">{pr.base}</span>
                      {pr.labels.map((l) => (
                        <span
                          key={l.name}
                          className="rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset"
                          style={{ color: `#${l.color}`, background: `#${l.color}1a`, boxShadow: `inset 0 0 0 1px #${l.color}40` }}
                        >
                          {l.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4 pl-8 text-xs text-fg-subtle md:pl-0">
                  <span className="font-mono tabular-nums">
                    <span className="text-ok">+{pr.additions}</span> <span className="text-bad">−{pr.deletions}</span>
                  </span>
                  {pr.comments > 0 && (
                    <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" />{pr.comments}</span>
                  )}
                  {pr.reviewers.length > 0 && <Badge className="font-normal">{pr.reviewers.length} reviewer{pr.reviewers.length > 1 ? "s" : ""}</Badge>}
                  <ReviewBadge pr={pr} />
                  <ChecksIcon state={pr.checks} />
                  <span className="w-20 text-right">{timeAgo(pr.updatedAt)}</span>
                  {pr.author && <Avatar src={pr.author.avatarUrl} login={pr.author.login} size={26} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
