import Link from "next/link";
import { Suspense } from "react";
import {
  BookOpen,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Rocket,
  Star,
  Users,
  UsersRound,
  Workflow,
} from "lucide-react";
import { DataError } from "@/components/data-error";
import { ChecksIcon, PrIcon, ReviewBadge, RunBadge } from "@/components/status-icons";
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ExternalLink,
  PageHeader,
  SkeletonGrid,
  SkeletonRows,
  Stat,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import {
  getBranches,
  getDocSources,
  getMembers,
  getPullRequests,
  getRecentRuns,
  getRepos,
  getTeams,
} from "@/lib/github/queries";
import { safe } from "@/lib/safe";
import { timeAgo } from "@/lib/utils";

export default function OverviewPage() {
  return (
    <>
      <Suspense fallback={<HeaderFallback />}>
        <Greeting />
      </Suspense>
      <Suspense fallback={<SkeletonGrid cards={6} className="mb-8 sm:grid-cols-3 xl:grid-cols-6" />}>
        <Stats />
      </Suspense>
      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Pull requests que piden atención"
            icon={<GitPullRequest className="size-4" />}
            action={<Link href="/pulls" className="text-xs text-aqua-300 hover:underline">Ver todos</Link>}
          />
          <Suspense fallback={<SkeletonRows rows={5} />}>
            <AttentionPrs />
          </Suspense>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Actividad de pipelines" icon={<Workflow className="size-4" />} />
          <Suspense fallback={<SkeletonRows rows={5} />}>
            <Runs />
          </Suspense>
        </Card>
      </div>
      <section className="mt-8">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-fg">
          <FolderGit2 className="size-4 text-aqua-400" /> Repositorios
        </h2>
        <Suspense fallback={<SkeletonGrid cards={6} />}>
          <Repos />
        </Suspense>
      </section>
    </>
  );
}

function HeaderFallback() {
  return (
    <div className="mb-8 space-y-3">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton h-8 w-80" />
    </div>
  );
}

async function Greeting() {
  const user = await requireUser();
  const c = config();
  const hour = Number(
    new Intl.DateTimeFormat("es", { hour: "numeric", hour12: false, timeZone: c.timeZone }).format(new Date()),
  );
  const hello = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  return (
    <PageHeader
      eyebrow={`Organización · ${c.org}`}
      title={
        <>
          {hello}, <span className="text-gradient">{(user.name ?? user.login).split(" ")[0]}</span>
        </>
      }
      description="Todo lo que pasa en la organización, leído en vivo desde GitHub con la App del portal."
      actions={
        <Link
          href="/ops"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-aqua-400 to-teal-glow px-3.5 py-2 text-sm font-medium text-bg shadow-glow transition hover:brightness-110"
        >
          <Rocket className="size-4" /> Nueva operación
        </Link>
      }
    />
  );
}

async function Stats() {
  await requireUser();
  const c = config();
  const [repos, members, teams, prs, branches, docs] = await Promise.all([
    safe(getRepos()),
    safe(getMembers()),
    safe(getTeams()),
    safe(getPullRequests()),
    safe(getBranches()),
    safe(getDocSources()),
  ]);
  const n = <T,>(r: { ok: boolean; data?: T[] }) => (r.ok ? (r.data?.length ?? 0) : "—");
  const stale = branches.ok
    ? branches.data.filter((b) => !b.isDefault && b.ageDays >= c.staleDays).length
    : "—";
  const waiting = prs.ok ? prs.data.filter((p) => p.reviewDecision === "REVIEW_REQUIRED" && !p.isDraft).length : 0;
  return (
    <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
      <Stat label="Repositorios" value={n(repos)} icon={<FolderGit2 className="size-4" />} hint="con la App instalada" />
      <Stat label="Miembros" value={n(members)} icon={<Users className="size-4" />} href="/teams" />
      <Stat label="Teams" value={n(teams)} icon={<UsersRound className="size-4" />} href="/teams" tone="violet" />
      <Stat
        label="PRs abiertos"
        value={n(prs)}
        icon={<GitPullRequest className="size-4" />}
        href="/pulls"
        tone="ok"
        hint={waiting ? `${waiting} esperando review` : undefined}
      />
      <Stat
        label="Ramas stale"
        value={stale}
        icon={<GitBranch className="size-4" />}
        href="/branches"
        tone="warn"
        hint={`más de ${c.staleDays} días`}
      />
      <Stat
        label="Fuentes de docs"
        value={n(docs)}
        icon={<BookOpen className="size-4" />}
        href="/docs"
        hint={docs.ok ? `${docs.data.reduce((a, s) => a + s.files.length, 0)} documentos` : undefined}
      />
    </div>
  );
}

async function AttentionPrs() {
  await requireUser();
  const res = await safe(getPullRequests());
  if (!res.ok) return <div className="p-5"><DataError error={res.error} hint={res.hint} /></div>;
  const score = (p: (typeof res.data)[number]) =>
    (p.checks === "FAILURE" ? 3 : 0) +
    (p.reviewDecision === "CHANGES_REQUESTED" ? 2 : 0) +
    (p.reviewDecision === "REVIEW_REQUIRED" ? 2 : 0) +
    (p.isDraft ? -3 : 0);
  const list = [...res.data].sort((a, b) => score(b) - score(a) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  if (!list.length) {
    return (
      <EmptyState icon={<Star className="size-5" />} title="Sin PRs abiertos">
        Todo al día. Los PRs nuevos aparecerán aquí.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {list.map((pr) => (
        <li key={pr.id}>
          <ExternalLink href={pr.url} className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-aqua-400/[0.03]">
            <span className="mt-0.5"><PrIcon pr={pr} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg">{pr.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
                <span className="font-mono text-fg-muted">{pr.repo}#{pr.number}</span>
                <span>·</span>
                <span>{timeAgo(pr.updatedAt)}</span>
                {pr.comments > 0 && (
                  <span className="inline-flex items-center gap-1"><MessageSquare className="size-3" />{pr.comments}</span>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ReviewBadge pr={pr} />
              <ChecksIcon state={pr.checks} />
              {pr.author && <Avatar src={pr.author.avatarUrl} login={pr.author.login} size={22} />}
            </div>
          </ExternalLink>
        </li>
      ))}
    </ul>
  );
}

async function Runs() {
  await requireUser();
  const res = await safe(getRecentRuns(8));
  if (!res.ok) return <div className="p-5"><DataError error={res.error} hint={res.hint} /></div>;
  if (!res.data.length) {
    return <EmptyState icon={<Workflow className="size-5" />} title="Sin ejecuciones recientes" />;
  }
  return (
    <ol className="relative px-5 py-3">
      <span className="absolute bottom-6 left-[29px] top-6 w-px bg-gradient-to-b from-aqua-400/40 via-line to-transparent" />
      {res.data.map((r) => (
        <li key={r.id} className="relative py-2.5 pl-8">
          <span
            className={`absolute left-[5px] top-4 size-2.5 rounded-full ring-4 ring-surface ${
              r.status !== "completed" ? "bg-warn animate-pulse" : r.conclusion === "success" ? "bg-ok" : r.conclusion === "failure" ? "bg-bad" : "bg-fg-subtle"
            }`}
          />
          <ExternalLink href={r.url} className="group block">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm text-fg group-hover:text-aqua-200">
                <span className="font-medium">{r.name}</span>
                <span className="text-fg-subtle"> · {r.title}</span>
              </p>
              <RunBadge status={r.status} conclusion={r.conclusion} />
            </div>
            <p className="mt-0.5 truncate text-xs text-fg-subtle">
              <span className="font-mono">{r.repo}</span> · {r.event} · {timeAgo(r.createdAt)}
            </p>
          </ExternalLink>
        </li>
      ))}
    </ol>
  );
}

async function Repos() {
  await requireUser();
  const res = await safe(getRepos());
  if (!res.ok) return <DataError error={res.error} hint={res.hint} />;
  if (!res.data.length) {
    return (
      <Card>
        <EmptyState icon={<FolderGit2 className="size-5" />} title="La App no ve repositorios">
          Instálala en la organización con acceso a los repos que quieras mostrar.
        </EmptyState>
      </Card>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {res.data.map((r, i) => (
        <Card
          key={r.name}
          className="group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-glow animate-fade-up"
          style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
        >
          <div className="flex items-start justify-between gap-2">
            <ExternalLink href={r.url} className="truncate font-mono text-sm font-medium text-fg group-hover:text-aqua-200">
              {r.name}
            </ExternalLink>
            <Badge tone={r.isPrivate ? "neutral" : "aqua"}>{r.isArchived ? "Archivado" : r.isPrivate ? "Privado" : "Público"}</Badge>
          </div>
          <p className="mt-2 line-clamp-2 min-h-10 text-sm text-fg-muted">{r.description ?? "Sin descripción"}</p>
          {r.topics.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {r.topics.slice(0, 4).map((t) => (
                <Badge key={t} tone="aqua" className="font-normal">{t}</Badge>
              ))}
            </div>
          )}
          <div className="mt-auto flex items-center gap-4 pt-4 text-xs text-fg-subtle">
            {r.language && (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: r.language.color ?? "#5c7784" }} />
                {r.language.name}
              </span>
            )}
            <Link href={`/pulls?repo=${encodeURIComponent(r.name)}`} className="inline-flex items-center gap-1 hover:text-aqua-300">
              <GitPullRequest className="size-3.5" /> {r.openPrs}
            </Link>
            <Link href={`/branches?repo=${encodeURIComponent(r.name)}`} className="inline-flex items-center gap-1 hover:text-aqua-300">
              <GitBranch className="size-3.5" /> ramas
            </Link>
            <span className="ml-auto">{timeAgo(r.pushedAt)}</span>
          </div>
        </Card>
      ))}
    </div>
  );
}
