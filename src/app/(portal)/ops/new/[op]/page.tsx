import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, GitBranch, ShieldCheck, Workflow } from "lucide-react";
import { OpIcon } from "@/components/op-icon";
import { OpsForm } from "@/components/ops-form";
import { Card, SkeletonRows } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { getOperations, getRepos } from "@/lib/github/queries";
import { targetRepos } from "@/lib/issueops";
import { createOpsRequest } from "@/lib/ops-actions";

export const metadata: Metadata = { title: "Nueva operación" };

export default function NewOpPage(props: PageProps<"/ops/new/[op]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/ops" className="mb-6 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-aqua-300">
        <ArrowLeft className="size-4" /> Operaciones
      </Link>
      <Suspense fallback={<Card><SkeletonRows rows={6} /></Card>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/ops/new/[op]">["params"];
  searchParams: PageProps<"/ops/new/[op]">["searchParams"];
}) {
  await requireUser();
  const { op: id } = await params;
  const sp = await searchParams;
  const { org, opsRepo } = config();
  const [ops, repos] = await Promise.all([getOperations(), getRepos().catch(() => [])]);
  const op = ops.find((o) => o.id === id);
  if (!op) notFound();
  // ?repo=...&environment=... from the Pipelines page; the form and the workflow validate them again.
  const initial = Object.fromEntries(
    op.fields.flatMap((f) => (typeof sp[f.id] === "string" ? [[f.id, (sp[f.id] as string).slice(0, 200)]] : [])),
  );
  const repoList = targetRepos(op);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card className="p-6 sm:p-8">
        <div className="mb-8 flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-aqua-400/25 to-teal-glow/10 text-aqua-200 ring-1 ring-aqua-400/30">
            <OpIcon name={op.icon} className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold text-fg">{op.title}</h1>
            <p className="mt-1 text-sm text-fg-muted">{op.description}</p>
          </div>
        </div>
        <OpsForm op={op} repos={repos.map((r) => r.name)} initial={initial} action={createOpsRequest.bind(null, op.id)} />
      </Card>
      <aside className="space-y-4">
        <Card className="p-5 text-sm">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-fg-subtle">Qué va a pasar</p>
          <ol className="space-y-3 text-fg-muted">
            <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs text-aqua-300">1</span>Se crea un issue en <span className="font-mono text-fg">{opsRepo}</span>.</li>
            <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs text-aqua-300">2</span>El workflow <span className="font-mono text-fg">issueops</span> valida los datos contra el catálogo.</li>
            {op.approvers && (
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs text-aqua-300">3</span>
                <span>Si aplica, alguien de <span className="font-mono text-fg">@{op.approvers}</span> comenta <code className="text-aqua-200">/approve</code>.</span>
              </li>
            )}
            <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs text-aqua-300">{op.approvers ? 4 : 3}</span>Se dispara el workflow destino y el issue se cierra con el enlace.</li>
          </ol>
        </Card>
        <Card className="space-y-3 p-5 text-xs text-fg-muted">
          <p className="flex items-center gap-2"><Workflow className="size-4 text-aqua-400" /><span className="font-mono">{repoList.length === 1 ? `${org}/${repoList[0]}` : `${org}/{${repoList.join(", ")}}`}</span></p>
          <p className="flex items-center gap-2"><GitBranch className="size-4 text-aqua-400" /><span className="font-mono">{op.workflow}{op.ref ? ` @ ${op.ref}` : ""}</span></p>
          {op.approval_required_for && (
            <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-aqua-400" />Aprobación en: {op.approval_required_for.join(", ")}</p>
          )}
        </Card>
      </aside>
    </div>
  );
}
