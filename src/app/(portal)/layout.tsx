import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { CommandPalette, SearchTrigger, type PaletteItem } from "@/components/command-palette";
import { LiveRefresh } from "@/components/live-refresh";
import { MobileNav, Sidebar } from "@/components/sidebar";
import { Avatar, Badge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getDocSources, getRepos } from "@/lib/github/queries";

export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const c = config();
  return (
    <div className="relative flex min-h-dvh">
      <div className="bg-grid pointer-events-none fixed inset-0 -z-10" />
      <Sidebar
        org={c.org}
        footer={
          <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-3 text-[11px] text-fg-subtle">
            <div className="flex items-center justify-between">
              <span>v{c.version}</span>
              <Badge tone={c.environment === "prod" ? "bad" : c.environment === "qa" ? "warn" : "aqua"}>
                {c.environment}
              </Badge>
            </div>
            {c.demo && <p className="mt-2 text-warn">Modo demo: datos de ejemplo</p>}
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-bg/60 px-4 backdrop-blur-xl sm:px-8">
          <MobileNav org={c.org} />
          <SearchTrigger />
          <div className="ml-auto flex items-center gap-3">
            <LiveRefresh />
            <div className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 ring-1 ring-line sm:pr-3">
              <Avatar src={user.avatarUrl} login={user.login} size={28} />
              <span className="hidden text-sm text-fg sm:inline">{user.name ?? user.login}</span>
            </div>
            {!c.demo && (
              <form action="/api/auth/logout" method="post">
                <button
                  title="Cerrar sesión"
                  className="grid size-9 place-items-center rounded-xl text-fg-subtle ring-1 ring-line hover:text-bad"
                >
                  <LogOut className="size-4" />
                </button>
              </form>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
      <Suspense>
        <Palette />
      </Suspense>
    </div>
  );
}

async function Palette() {
  const c = config();
  const [repos, docs] = await Promise.all([
    getRepos().catch(() => []),
    getDocSources().catch(() => []),
  ]);
  const items: PaletteItem[] = [
    ...repos.map((r) => ({
      label: r.name,
      href: `/branches?repo=${encodeURIComponent(r.name)}`,
      group: "repo" as const,
      hint: r.description ?? undefined,
    })),
    ...docs.flatMap((s) =>
      s.files.map((f) => ({
        label: f.title,
        href: s.repo === c.wikiRepo ? `/wiki/${f.path}` : `/docs/${s.repo}/${f.path}`,
        group: "doc" as const,
        hint: `${s.repo} · ${f.path}`,
      })),
    ),
  ];
  return <CommandPalette items={items} />;
}

function ShellFallback() {
  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-64 border-r border-line bg-surface/40 lg:block" />
      <div className="flex-1">
        <div className="h-16 border-b border-line" />
        <div className="mx-auto max-w-[1400px] space-y-4 px-8 py-8">
          <div className="skeleton h-8 w-64" />
          <div className="skeleton h-4 w-96" />
        </div>
      </div>
    </div>
  );
}
