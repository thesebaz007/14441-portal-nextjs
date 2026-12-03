import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { ChevronRight, FileText, Folder, History, PencilLine } from "lucide-react";
import { MermaidBlocks } from "@/components/mermaid";
import { Toc } from "@/components/toc";
import { Card, ExternalLink, linkButton } from "@/components/ui";
import { config } from "@/lib/config";
import { getDocSources, getFileText, TAGS } from "@/lib/github/queries";
import type { DocSource } from "@/lib/github/types";
import { renderMarkdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";

async function renderDoc(repo: string, path: string, branch: string, org: string, linkBase: string) {
  "use cache";
  cacheTag(TAGS.docs, `${TAGS.docs}:${repo}`);
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const text = await getFileText(repo, path, branch);
  if (text === null) return null;
  return renderMarkdown(text, { org, repo, path, branch, linkBase });
}

/**
 * One Markdown file of a repo with its file tree, breadcrumbs and table of contents.
 * Callers must have checked the session (requireUser) before rendering it.
 */
export async function DocView({
  repo,
  path,
  linkBase,
  back,
  crumbRoot,
}: {
  repo: string;
  path: string;
  linkBase: string;
  back: { href: string; label: string };
  crumbRoot: string;
}) {
  const { org } = config();
  const sources = await getDocSources().catch(() => [] as DocSource[]);
  const source = sources.find((s) => s.repo === repo);
  const branch = source?.defaultBranch ?? "main";
  const doc = await renderDoc(repo, path, branch, org, linkBase);
  if (!doc) notFound();

  const crumbs = path.split("/");
  return (
    <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] 2xl:grid-cols-[240px_minmax(0,1fr)_220px]">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-8rem)] overflow-y-auto pr-2">
          <Link href={back.href} className="mb-4 block text-xs text-fg-subtle hover:text-aqua-300">← {back.label}</Link>
          <p className="mb-3 truncate font-mono text-xs font-semibold text-fg">{repo}</p>
          {source && <FileTree source={source} current={path} linkBase={linkBase} />}
        </div>
      </aside>

      <article className="min-w-0">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Ruta" className="flex min-w-0 flex-wrap items-center gap-1 font-mono text-xs text-fg-subtle">
            <Link href={back.href} className="hover:text-aqua-300">{crumbRoot}</Link>
            {crumbs.map((c, i) => (
              <span key={i} className="inline-flex items-center gap-1">
                <ChevronRight className="size-3" />
                <span className={i === crumbs.length - 1 ? "text-aqua-200" : ""}>{c}</span>
              </span>
            ))}
          </nav>
          <div className="flex shrink-0 gap-2">
            <ExternalLink href={`https://github.com/${org}/${repo}/commits/${branch}/${path}`} className={cn(linkButton.ghost, "px-2.5 py-1.5 text-xs")}>
              <History className="size-3.5" /> Historial
            </ExternalLink>
            <ExternalLink href={`https://github.com/${org}/${repo}/edit/${branch}/${path}`} className={cn(linkButton.ghost, "px-2.5 py-1.5 text-xs")}>
              <PencilLine className="size-3.5" /> Editar
            </ExternalLink>
          </div>
        </div>
        <Card className="px-6 py-8 sm:px-10 sm:py-10">
          <div className="markdown animate-fade-up" dangerouslySetInnerHTML={{ __html: doc.html }} />
        </Card>
        <MermaidBlocks hash={`${repo}-${path}`.replace(/[^a-z0-9]/gi, "")} />
      </article>

      <aside className="hidden 2xl:block">
        <div className="sticky top-24">
          <Toc headings={doc.headings} />
        </div>
      </aside>
    </div>
  );
}

function FileTree({ source, current, linkBase }: { source: DocSource; current: string; linkBase: string }) {
  const groups = new Map<string, DocSource["files"]>();
  for (const f of source.files) {
    const dir = f.path.split("/").slice(0, -1).join("/");
    groups.set(dir, [...(groups.get(dir) ?? []), f]);
  }
  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([dir, files]) => (
        <div key={dir || "root"}>
          {dir && (
            <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
              <Folder className="size-3.5" /> {dir}
            </p>
          )}
          <ul className="space-y-0.5">
            {files.map((f) => {
              const active = f.path === current;
              return (
                <li key={f.path}>
                  <Link
                    href={`${linkBase}/${f.path}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm capitalize transition",
                      active ? "bg-aqua-400/10 text-aqua-200 ring-1 ring-inset ring-aqua-400/20" : "text-fg-muted hover:bg-surface-3/60 hover:text-fg",
                    )}
                  >
                    <FileText className={cn("size-3.5 shrink-0", active ? "text-aqua-300" : "text-fg-subtle")} />
                    <span className="truncate">{f.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function DocSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="hidden space-y-2 lg:block">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-6" />)}
      </div>
      <Card className="space-y-4 p-10">
        <div className="skeleton h-9 w-2/3" />
        {Array.from({ length: 10 }, (_, i) => <div key={i} className="skeleton h-3.5" style={{ width: `${95 - (i % 4) * 12}%` }} />)}
      </Card>
    </div>
  );
}
