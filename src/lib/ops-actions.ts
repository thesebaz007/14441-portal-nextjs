"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { installationOctokit } from "@/lib/github/client";
import { getOperations, TAGS } from "@/lib/github/queries";
import { resolveTarget, validateInputs, type OpsPayload } from "@/lib/issueops";

export type OpsFormState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> };

/** Creates the IssueOps issue. The workflow in the ops repo validates it again. */
export async function createOpsRequest(opId: string, _prev: OpsFormState, form: FormData): Promise<OpsFormState> {
  const user = await requireUser();
  const c = config();
  const op = (await getOperations()).find((o) => o.id === opId);
  if (!op) return { error: "La operación ya no existe en el catálogo." };

  const values: Record<string, string> = {};
  for (const f of op.fields) values[f.id] = String(form.get(f.id) ?? "").trim();
  const reason = String(form.get("__reason") ?? "").trim().slice(0, 500);
  const fieldErrors = validateInputs(op, values);
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };
  const target = resolveTarget(op, values);
  if (!target) return { error: "El repositorio destino no está permitido para esta operación.", values };
  if (c.demo) return { error: "Modo demo: aquí se crearía el issue en el repo de operaciones.", values };

  const inputs = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ""));
  const payload: OpsPayload = { operation: op.id, requested_by: user.login, inputs };
  const env = inputs.environment;
  const title = `[IssueOps] ${op.title} · ${target.repo}${env ? ` → ${env}` : ""}`;
  const rows = op.fields
    .filter((f) => inputs[f.id])
    .map((f) => `| ${f.label} | \`${inputs[f.id].replace(/[|`]/g, "")}\` |`)
    .join("\n");
  const body = [
    `**Operación:** ${op.title} (\`${op.id}\`)`,
    `**Destino:** \`${c.org}/${target.repo}\` · workflow \`${op.workflow}\``,
    `**Solicitado por:** @${user.login} desde el portal`,
    "",
    "| Campo | Valor |",
    "|---|---|",
    rows,
    reason ? `\n**Motivo:**\n\n> ${reason.replace(/\n/g, "\n> ")}` : "",
    "",
    "```json issueops",
    JSON.stringify(payload, null, 2),
    "```",
    "",
    op.approvers
      ? `<sub>El workflow \`issueops\` valida esta solicitud. Si requiere aprobación, un miembro de \`@${c.org}/${op.approvers}\` comenta \`/approve\` o \`/reject\`.</sub>`
      : "<sub>El workflow `issueops` valida y ejecuta esta solicitud.</sub>",
  ].join("\n");

  const o = await installationOctokit();
  let number: number;
  try {
    const { data } = await o.rest.issues.create({
      owner: c.org,
      repo: c.opsRepo,
      title,
      body,
      labels: ["issueops", `op:${op.id}`],
    });
    number = data.number;
  } catch {
    try {
      // Labels may not exist yet; the workflow adds them on its first run.
      const { data } = await o.rest.issues.create({ owner: c.org, repo: c.opsRepo, title, body });
      number = data.number;
    } catch (e) {
      return { error: `GitHub rechazó la solicitud: ${(e as Error).message}`, values };
    }
  }
  updateTag(TAGS.ops);
  redirect(`/ops?created=${number}`);
}
