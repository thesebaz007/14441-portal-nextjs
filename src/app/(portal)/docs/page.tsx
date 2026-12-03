import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, FileText, Library, Sparkles } from "lucide-react";
import { DataError } from "@/components/data-error";
import { Badge, Card, EmptyState, PageHeader, SkeletonGrid } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getDocSources } from "@/lib/github/queries";
import { safe } from "@/lib/safe";

export const metadata: Metadata = { title: "Documentación" };

export default function DocsIndex() {
  return (
    <>
      <PageHeader
        eyebrow="Conocimiento"
        title="Documentación"
        description="Markdown de los repositorios de la organización, renderizado en vivo con diagramas, código y tablas."
      />
      <Suspense fallback={<SkeletonGrid cards={4} />}>
        <Sources />
      </Suspense>
    </>
  );
}

async function Sources() {
  await requireUser();
  const { docsTopic, org, wikiRepo } = config();
  const res = await safe(getDocSources());
  if (!res.ok) return <DataError error={res.error} hint={res.hint} />;
  if (!res.data.length) {
    return (
      <Card>
        <EmptyState icon={<BookOpen className="size-5" />} title="Aún no hay documentación">
          Agrega un README.md o una carpeta <code>docs/</code>, o marca un repo con el topic <code>{docsTopic}</code>.
        </EmptyState>
      </Card>
    );
  }
  const hubs = res.data.filter((s) => s.isDocsRepo);
  const rest = res.data.filter((s) => !s.isDocsRepo);
  return (
    <div className="space-y-10">
      {hubs.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-fg">
            <Library className="size-4 text-aqua-400" /> Repositorios de documentación
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {hubs.map((s) => {
              const folders = [...new Set(s.files.map((f) => f.path.split("/").slice(0, -1).join("/")).filter(Boolean))];
              return (
                <Link key={s.repo} href={s.repo === wikiRepo ? "/wiki" : `/docs/${s.repo}/${s.files[0].path}`} className="group block rounded-2xl">
                  <Card className="relative overflow-hidden p-6 transition group-hover:-translate-y-0.5 group-hover:shadow-glow">
                    <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-gradient-to-br from-aqua-400/20 to-teal-glow/5 blur-3xl" />
                    <div className="flex items-center gap-3">
                      <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-aqua-400/25 to-teal-glow/10 text-aqua-200 ring-1 ring-aqua-400/30">
                        <BookOpen className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg group-hover:text-aqua-200">{s.repo}</p>
                        <p className="truncate text-sm text-fg-muted">{s.description ?? `${org}/${s.repo}`}</p>
                      </div>
                      <Badge tone="aqua" className="ml-auto"><Sparkles className="size-3" />{docsTopic}</Badge>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {folders.slice(0, 8).map((f) => (
                        <span key={f} className="rounded-lg bg-surface-3/70 px-2 py-1 font-mono text-[11px] text-fg-muted">{f}/</span>
                      ))}
                    </div>
                    <p className="mt-4 text-xs text-fg-subtle">{s.files.length} documentos</p>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-fg">
            <FileText className="size-4 text-aqua-400" /> README y docs/ de cada repositorio
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((s) => (
              <Card key={s.repo} className="p-5">
                <Link href={`/docs/${s.repo}/${s.files[0].path}`} className="font-mono text-sm font-medium text-fg hover:text-aqua-200">
                  {s.repo}
                </Link>
                <ul className="mt-3 space-y-1">
                  {s.files.slice(0, 6).map((f) => (
                    <li key={f.path}>
                      <Link href={`/docs/${s.repo}/${f.path}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm text-fg-muted hover:bg-surface-3/60 hover:text-fg">
                        <FileText className="size-3.5 text-fg-subtle" />
                        <span className="truncate capitalize">{f.title}</span>
                      </Link>
                    </li>
                  ))}
                  {s.files.length > 6 && <li className="px-2 text-xs text-fg-subtle">+{s.files.length - 6} más</li>}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
