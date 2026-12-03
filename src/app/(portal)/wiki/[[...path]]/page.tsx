import type { Metadata } from "next";
import { Suspense } from "react";
import { BookMarked } from "lucide-react";
import { DocSkeleton, DocView } from "@/components/doc-view";
import { Card, EmptyState, ExternalLink, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getDocSources } from "@/lib/github/queries";

type Props = PageProps<"/wiki/[[...path]]">;

export const metadata: Metadata = { title: "Wiki" };

export default function WikiPage(props: Props) {
  return (
    <Suspense fallback={<DocSkeleton />}>
      <Wiki params={props.params} />
    </Suspense>
  );
}

/** The org wiki: a docs-as-code repo (WIKI_REPO) read live with the GitHub App. */
async function Wiki({ params }: { params: Props["params"] }) {
  await requireUser();
  const { org, wikiRepo } = config();
  const { path } = await params;
  const source = (await getDocSources().catch(() => [])).find((s) => s.repo === wikiRepo);

  if (!source) {
    return (
      <>
        <PageHeader eyebrow="Conocimiento" title="Wiki" description="La wiki de ingeniería, leída en vivo desde su repositorio." />
        <Card>
          <EmptyState icon={<BookMarked className="size-5" />} title={`No encuentro el repositorio ${wikiRepo}`}>
            Crea{" "}
            <ExternalLink className="text-aqua-300" href={`https://github.com/organizations/${org}/repositories/new`}>
              {org}/{wikiRepo}
            </ExternalLink>{" "}
            con un <code>README.md</code>. La GitHub App lo ve automáticamente si está instalada en todos los repos.
          </EmptyState>
        </Card>
      </>
    );
  }

  const file = path?.length
    ? path.map(decodeURIComponent).join("/")
    : (source.files.find((f) => /^readme\.md$/i.test(f.path))?.path ?? source.files[0].path);
  return (
    <DocView repo={wikiRepo} path={file} linkBase="/wiki" back={{ href: "/wiki", label: "Inicio de la wiki" }} crumbRoot="wiki" />
  );
}
