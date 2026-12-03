import type { Metadata } from "next";
import { Suspense } from "react";
import { DocSkeleton, DocView } from "@/components/doc-view";
import { requireUser } from "@/lib/auth";

type Props = PageProps<"/docs/[repo]/[...path]">;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { path } = await props.params;
  return { title: path.at(-1)?.replace(/\.(md|mdx|markdown)$/i, "") ?? "Docs" };
}

export default function DocPage(props: Props) {
  return (
    <Suspense fallback={<DocSkeleton />}>
      <Doc params={props.params} />
    </Suspense>
  );
}

async function Doc({ params }: { params: Props["params"] }) {
  await requireUser();
  const { repo, path } = await params;
  return (
    <DocView
      repo={repo}
      path={path.map(decodeURIComponent).join("/")}
      linkBase={`/docs/${repo}`}
      back={{ href: "/docs", label: "Toda la documentación" }}
      crumbRoot="docs"
    />
  );
}
