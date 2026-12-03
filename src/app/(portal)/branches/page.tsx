import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeft, GitBranch, GitPullRequest, Shield } from "lucide-react";
import { Chips, withParam } from "@/components/chips";
import { DataError } from "@/components/data-error";
import { FilterInput } from "@/components/filter-input";
import { Badge, Card, CardHeader, EmptyState, ExternalLink, PageHeader, SkeletonRows } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getBranches } from "@/lib/github/queries";
import { safe } from "@/lib/safe";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Ramas stale" };

export default function BranchesPage(props: PageProps<"/branches">) {
  return (
    <>
      <Suspense fallback={<div className="mb-8 skeleton h-16 w-96" />}>
        <Header />
      </Suspense>
      <Suspense fallback={<Card><SkeletonRows rows={8} /></Card>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Header() {
  await requireUser();
  const { staleDays } = config();
  return (
    <PageHeader
      eyebrow="Higiene"
      title="Ramas stale"
      description={`Ramas sin commits en más de ${staleDays} días. Candidatas a borrar o a cerrar su trabajo.`}
    />
  );
}

function ageTone(days: number, stale: number) {
  if (days >= stale * 3) return "bad";
  if (days >= stale) return "warn";
  return "ok";
}

async function Content({ searchParams }: { searchParams: PageProps<"/branches">["searchParams"] }) {
  await requireUser();
  const { staleDays, org } = config();
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const q = str(sp.q)?.toLowerCase() ?? "";
  const repo = str(sp.repo);
  const view = str(sp.view) ?? "stale";
  const res = await safe(getBranches());
  if (!res.ok) return <DataError error={res.error} hint={res.hint} />;

  const scoped = res.data.filter(
    (b) => (!repo || b.repo === repo) && (!q || `${b.repo} ${b.name} ${b.lastCommitter ?? ""}`.toLowerCase().includes(q)),
  );
  const isStale = (b: (typeof scoped)[number]) => !b.isDefault && b.ageDays >= staleDays;
  const list = (view === "stale" ? scoped.filter(isStale) : view === "nopr" ? scoped.filter((b) => isStale(b) && !b.openPr) : scoped)
    .sort((a, b) => b.ageDays - a.ageDays);

  // Stale count per repo for the summary bars.
  const perRepo = new Map<string, { stale: number; total: number }>();
  for (const b of res.data) {
    const r = perRepo.get(b.repo) ?? { stale: 0, total: 0 };
    r.total++;
    if (isStale(b)) r.stale++;
    perRepo.set(b.repo, r);
  }
  const summary = [...perRepo.entries()].sort((a, b) => b[1].stale - a[1].stale);
  const max = Math.max(1, ...summary.map(([, v]) => v.stale));
  const current = { q: str(sp.q), repo, view: str(sp.view) };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <FilterInput placeholder="Repo, rama o autor…" />
            {repo && (
              <a href={withParam("/branches", current, "repo")} className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-aqua-300 hover:underline">
                <ArrowLeft className="size-3" /> {repo}
              </a>
            )}
          </div>
          <Chips
            items={[
              { label: "Stale", href: withParam("/branches", current, "view"), active: view === "stale", count: scoped.filter(isStale).length },
              { label: "Stale sin PR", href: withParam("/branches", current, "view", "nopr"), active: view === "nopr", count: scoped.filter((b) => isStale(b) && !b.openPr).length },
              { label: "Todas", href: withParam("/branches", current, "view", "all"), active: view === "all", count: scoped.length },
            ]}
          />
        </div>
        <Card className="overflow-hidden">
          {list.length === 0 ? (
            <EmptyState icon={<GitBranch className="size-5" />} title="Nada stale por aquí">
              Ninguna rama supera {staleDays} días sin commits.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-fg-subtle">
                    <th className="px-5 py-3 font-medium">Rama</th>
                    <th className="px-3 py-3 font-medium">Repositorio</th>
                    <th className="px-3 py-3 font-medium">Último commit</th>
                    <th className="px-3 py-3 text-right font-medium">Edad</th>
                    <th className="px-5 py-3 text-right font-medium">PR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((b) => {
                    const tone = ageTone(b.ageDays, staleDays);
                    return (
                      <tr key={`${b.repo}/${b.name}`} className="transition hover:bg-aqua-400/[0.03]">
                        <td className="px-5 py-3">
                          <ExternalLink
                            href={`https://github.com/${org}/${b.repo}/tree/${encodeURIComponent(b.name)}`}
                            className="inline-flex items-center gap-2 font-mono text-[13px] text-fg hover:text-aqua-200"
                          >
                            {b.isDefault ? <Shield className="size-3.5 text-aqua-400" /> : <GitBranch className="size-3.5 text-fg-subtle" />}
                            {b.name}
                          </ExternalLink>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-fg-muted">{b.repo}</td>
                        <td className="px-3 py-3 text-xs text-fg-subtle">
                          {b.lastCommitUrl ? (
                            <ExternalLink href={b.lastCommitUrl} className="hover:text-aqua-300">{timeAgo(b.lastCommitAt)}</ExternalLink>
                          ) : (
                            timeAgo(b.lastCommitAt)
                          )}
                          {b.lastCommitter && <> · {b.lastCommitter}</>}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {b.isDefault ? (
                            <Badge tone="aqua">default</Badge>
                          ) : (
                            <Badge tone={tone}>{Number.isFinite(b.ageDays) ? `${b.ageDays} d` : "—"}</Badge>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {b.openPr ? (
                            <ExternalLink href={b.openPr.url} className="inline-flex items-center gap-1 text-xs text-ok hover:underline">
                              <GitPullRequest className="size-3.5" />#{b.openPr.number}
                            </ExternalLink>
                          ) : (
                            <span className="text-xs text-fg-subtle">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
      <Card className="h-fit">
        <CardHeader title="Stale por repositorio" icon={<GitBranch className="size-4" />} />
        <ul className="space-y-4 p-5">
          {summary.map(([name, v]) => (
            <li key={name}>
              <a href={withParam("/branches", current, "repo", name)} className="group block">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="truncate font-mono text-fg-muted group-hover:text-aqua-200">{name}</span>
                  <span className="tabular-nums text-fg-subtle">{v.stale}/{v.total}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className={cn("h-full rounded-full bg-gradient-to-r", v.stale ? "from-warn/80 to-bad/80" : "from-ok/60 to-ok/60")}
                    style={{ width: `${v.stale ? Math.max(6, (v.stale / max) * 100) : 100}%` }}
                  />
                </div>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
