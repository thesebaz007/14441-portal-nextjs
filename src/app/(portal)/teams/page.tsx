import type { Metadata } from "next";
import { Suspense } from "react";
import { Crown, FolderGit2, Lock, Shield, Users, UsersRound } from "lucide-react";
import { Chips, withParam } from "@/components/chips";
import { DataError } from "@/components/data-error";
import { FilterInput } from "@/components/filter-input";
import { Avatar, AvatarStack, Badge, Card, CardHeader, EmptyState, ExternalLink, PageHeader, SkeletonGrid, SkeletonRows } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getMembers, getTeams } from "@/lib/github/queries";
import { safe } from "@/lib/safe";

export const metadata: Metadata = { title: "Teams y miembros" };

export default function TeamsPage(props: PageProps<"/teams">) {
  return (
    <>
      <PageHeader
        eyebrow="Personas"
        title="Teams y miembros"
        description="Estructura de la organización: quién está en qué team y con qué rol."
      />
      <Suspense fallback={<><SkeletonGrid cards={4} /><Card className="mt-8"><SkeletonRows /></Card></>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/teams">["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").toLowerCase();
  const role = typeof sp.role === "string" ? sp.role : undefined;
  const [teams, members] = await Promise.all([safe(getTeams()), safe(getMembers())]);

  const matchPerson = (p: { login: string; name: string | null }) =>
    !q || p.login.toLowerCase().includes(q) || (p.name ?? "").toLowerCase().includes(q);

  const teamList = teams.ok
    ? teams.data.filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          (t.description ?? "").toLowerCase().includes(q) ||
          t.members.some(matchPerson),
      )
    : [];
  const memberList = members.ok
    ? members.data.filter((m) => matchPerson(m) && (!role || m.role === role))
    : [];
  const teamsByMember = new Map<string, string[]>();
  if (teams.ok) {
    for (const t of teams.data) for (const m of t.members) teamsByMember.set(m.login, [...(teamsByMember.get(m.login) ?? []), t.name]);
  }
  const current = { q: sp.q as string | undefined, role };

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterInput placeholder="Buscar team o persona…" />
        {members.ok && (
          <Chips
            items={[
              { label: "Todos", href: withParam("/teams", current, "role"), active: !role, count: members.data.length },
              { label: "Admins", href: withParam("/teams", current, "role", "ADMIN"), active: role === "ADMIN", count: members.data.filter((m) => m.role === "ADMIN").length },
              { label: "Miembros", href: withParam("/teams", current, "role", "MEMBER"), active: role === "MEMBER", count: members.data.filter((m) => m.role === "MEMBER").length },
            ]}
          />
        )}
      </div>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-fg">
          <UsersRound className="size-4 text-aqua-400" /> Teams
          {teams.ok && <span className="text-fg-subtle">{teamList.length}</span>}
        </h2>
        {!teams.ok ? (
          <DataError error={teams.error} hint={teams.hint} />
        ) : teamList.length === 0 ? (
          <Card><EmptyState icon={<UsersRound className="size-5" />} title={q ? "Ningún team coincide" : "La organización no tiene teams"} /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {teamList.map((t, i) => (
              <Card key={t.slug} className="flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-glow animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <ExternalLink href={t.url} className="font-semibold text-fg hover:text-aqua-200">{t.name}</ExternalLink>
                    <p className="font-mono text-xs text-fg-subtle">@{t.slug}{t.parent && <> · hijo de @{t.parent}</>}</p>
                  </div>
                  {t.privacy === "SECRET" ? (
                    <Badge><Lock className="size-3" /> Secreto</Badge>
                  ) : (
                    <Badge tone="aqua">Visible</Badge>
                  )}
                </div>
                <p className="mt-3 line-clamp-2 min-h-10 text-sm text-fg-muted">{t.description ?? "Sin descripción"}</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  {t.members.length ? <AvatarStack people={t.members} /> : <span className="text-xs text-fg-subtle">Sin miembros</span>}
                  <div className="flex items-center gap-3 text-xs text-fg-subtle">
                    <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{t.members.length}</span>
                    <span className="inline-flex items-center gap-1"><FolderGit2 className="size-3.5" />{t.repoCount}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card className="mt-8">
        <CardHeader title={<>Miembros {members.ok && <span className="font-normal text-fg-subtle">{memberList.length}</span>}</>} icon={<Users className="size-4" />} />
        {!members.ok ? (
          <div className="p-5"><DataError error={members.error} hint={members.hint} /></div>
        ) : memberList.length === 0 ? (
          <EmptyState icon={<Users className="size-5" />} title="Nadie coincide con el filtro" />
        ) : (
          <ul className="grid divide-line sm:grid-cols-2 xl:grid-cols-3">
            {memberList.map((m) => (
              <li key={m.login} className="border-b border-line">
                <ExternalLink href={`https://github.com/${m.login}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-aqua-400/[0.03]">
                  <Avatar src={m.avatarUrl} login={m.login} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-medium text-fg">
                      {m.name ?? m.login}
                      {m.role === "ADMIN" && <Crown aria-label="Admin" className="size-3.5 text-warn" />}
                    </p>
                    <p className="truncate text-xs text-fg-subtle">
                      @{m.login}
                      {teamsByMember.get(m.login)?.length ? <> · {teamsByMember.get(m.login)!.join(", ")}</> : null}
                    </p>
                  </div>
                  {m.role === "ADMIN" ? <Badge tone="warn"><Shield className="size-3" />Admin</Badge> : <Badge>Miembro</Badge>}
                </ExternalLink>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
