// IssueOps handler, run by .github/workflows/issueops.yml through actions/github-script.
// Flow: issue opened -> validate against catalog -> (approval) -> workflow_dispatch -> close.
const fs = require("node:fs");

const LABELS = {
  base: { name: "issueops", color: "22d3ee", description: "Solicitud IssueOps" },
  pending: { name: "issueops:pending", color: "fbbf24", description: "Esperando aprobación" },
  approved: { name: "issueops:approved", color: "2dd4bf", description: "Aprobada" },
  dispatched: { name: "issueops:dispatched", color: "34d399", description: "Workflow disparado" },
  rejected: { name: "issueops:rejected", color: "fb7185", description: "Rechazada" },
  failed: { name: "issueops:failed", color: "d73a4a", description: "Inválida o falló" },
};
const STATUS = ["pending", "approved", "dispatched", "rejected", "failed"];

function parsePayload(body) {
  const m = (body || "").match(/```json issueops\s*\n([\s\S]*?)\n```/);
  if (!m) return null;
  try {
    const p = JSON.parse(m[1]);
    if (!p || typeof p.operation !== "string" || typeof p.inputs !== "object" || Array.isArray(p.inputs)) return null;
    return p;
  } catch {
    return null;
  }
}

function validate(op, inputs) {
  const errors = [];
  const known = new Set(op.fields.map((f) => f.id));
  for (const key of Object.keys(inputs)) if (!known.has(key)) errors.push(`Campo desconocido: \`${key}\``);
  for (const f of op.fields) {
    const v = inputs[f.id];
    if (v === undefined || v === "") {
      if (f.required) errors.push(`Falta **${f.label}**`);
      continue;
    }
    if (typeof v !== "string" || v.length > 200) errors.push(`**${f.label}** no es válido`);
    else if (f.type === "environment" && op.environments && !op.environments.includes(v)) errors.push(`Ambiente no permitido: \`${v}\``);
    else if (f.type === "repo" && op.repos && !op.repos.includes(v)) errors.push(`Repositorio no permitido: \`${v}\``);
    else if (f.type === "select" && f.options && !f.options.map(String).includes(v)) errors.push(`Opción no válida en **${f.label}**`);
    else if (f.pattern && !new RegExp(f.pattern).test(v)) errors.push(`**${f.label}** no cumple el formato \`${f.pattern}\``);
  }
  return errors;
}

// Same rules as src/lib/issueops.ts (resolveTarget): with `repos`, the target repo comes from the
// field of type `repo`, must be in the allow-list and is not sent to the workflow.
function resolveTarget(op, inputs) {
  const multi = Array.isArray(op.repos) && op.repos.length > 0;
  const field = multi ? (op.fields.find((f) => f.type === "repo") || {}).id : undefined;
  const allowed = multi ? op.repos : op.repo ? [op.repo] : [];
  const repo = field ? inputs[field] : op.repo;
  if (!repo || !allowed.includes(repo)) return null;
  const rest = Object.fromEntries(Object.entries(inputs).filter(([k, v]) => k !== field && v !== ""));
  return { repo, inputs: rest };
}

function needsApproval(op, inputs) {
  if (Array.isArray(op.approval_required_for)) return op.approval_required_for.includes(inputs.environment);
  return Boolean(op.approvers);
}

module.exports = async function run({ github, context, core }) {
  const { owner, repo } = context.repo;
  const issue = context.payload.issue;
  const number = issue.number;
  const catalog = JSON.parse(fs.readFileSync(process.env.CATALOG_JSON, "utf8"));
  const appBot = `${process.env.APP_SLUG}[bot]`;

  const comment = (body) => github.rest.issues.createComment({ owner, repo, issue_number: number, body });
  const labelsOf = async () =>
    (await github.rest.issues.listLabelsOnIssue({ owner, repo, issue_number: number })).data.map((l) => l.name);

  async function ensureLabels() {
    for (const l of Object.values(LABELS)) {
      try {
        await github.rest.issues.createLabel({ owner, repo, ...l });
      } catch (e) {
        if (e.status !== 422) throw e; // 422 = already exists
      }
    }
  }
  async function setStatus(status, extra = []) {
    const keep = (await labelsOf()).filter((n) => !STATUS.some((s) => n === LABELS[s].name));
    await github.rest.issues.setLabels({
      owner,
      repo,
      issue_number: number,
      labels: [...new Set([...keep, LABELS.base.name, LABELS[status].name, ...extra])],
    });
  }
  async function close(reason) {
    await github.rest.issues.update({ owner, repo, issue_number: number, state: "closed", state_reason: reason });
  }
  async function fail(message) {
    await setStatus("failed");
    await comment(`### ❌ Solicitud inválida\n\n${message}`);
    await close("not_planned");
    core.setFailed(message);
  }
  async function isApprover(team, user) {
    try {
      const { data } = await github.rest.teams.getMembershipForUserInOrg({ org: owner, team_slug: team, username: user });
      return data.state === "active";
    } catch {
      return false;
    }
  }

  // Who asked: the portal (bot) puts the signed-in login in the payload;
  // anyone else who opens such an issue by hand is the requester themself.
  const payload = parsePayload(issue.body);
  if (!payload) return fail("No se encontró un bloque ```json issueops``` válido.");
  const requester = issue.user.login === appBot ? payload.requested_by : issue.user.login;
  const op = (catalog.operations || []).find((o) => o.id === payload.operation);

  async function dispatch(approvedBy) {
    const target = resolveTarget(op, payload.inputs);
    if (!target) return fail("El repositorio destino no está permitido para esta operación.");
    const { repo: targetRepo, inputs } = target;
    let ref = op.ref;
    if (!ref) ref = (await github.rest.repos.get({ owner, repo: targetRepo })).data.default_branch;
    try {
      await github.rest.actions.createWorkflowDispatch({ owner, repo: targetRepo, workflow_id: op.workflow, ref, inputs });
    } catch (e) {
      await setStatus("failed");
      await comment(`### ❌ No se pudo disparar \`${op.workflow}\`\n\n\`${e.message}\``);
      core.setFailed(e.message);
      return;
    }
    const runs = `https://github.com/${owner}/${targetRepo}/actions/workflows/${op.workflow}`;
    await setStatus("dispatched", [`op:${op.id}`]);
    await comment(
      [
        `### 🚀 Ejecutando \`${op.workflow}\``,
        "",
        `- Repositorio: \`${owner}/${targetRepo}\` @ \`${ref}\``,
        `- Solicitado por: @${requester}${approvedBy ? `\n- Aprobado por: @${approvedBy}` : ""}`,
        `- Runs: ${runs}`,
      ].join("\n"),
    );
    await close("completed");
  }

  // ---------------------------------------------------------------- new request
  if (context.eventName === "issues") {
    await ensureLabels();
    // The repo is public: only the portal or members of the org may request operations.
    if (issue.user.login !== appBot) {
      let member = false;
      try {
        await github.rest.orgs.checkMembershipForUser({ org: owner, username: issue.user.login });
        member = true;
      } catch {
        member = false;
      }
      if (!member) return fail("Solo miembros de la organización pueden solicitar operaciones.");
    }
    if (!op) return fail(`La operación \`${payload.operation}\` no existe en el catálogo.`);
    const errors = validate(op, payload.inputs);
    if (errors.length) return fail(errors.map((e) => `- ${e}`).join("\n"));
    const target = resolveTarget(op, payload.inputs);
    if (!target) return fail("El repositorio destino no está permitido para esta operación.");

    if (needsApproval(op, payload.inputs)) {
      await setStatus("pending", [`op:${op.id}`]);
      await comment(
        [
          `### ⏳ Esperando aprobación`,
          "",
          `**${op.title}** en \`${owner}/${target.repo}\`${payload.inputs.environment ? ` → \`${payload.inputs.environment}\`` : ""}.`,
          "",
          `Un miembro de \`@${owner}/${op.approvers}\` debe comentar \`/approve\` para ejecutarla o \`/reject <motivo>\` para rechazarla.`,
        ].join("\n"),
      );
      return;
    }
    return dispatch(null);
  }

  // ------------------------------------------------------------ /approve /reject
  const actor = context.payload.comment.user.login;
  const command = context.payload.comment.body.trim().split(/\s+/)[0];
  const labels = await labelsOf();
  if (!labels.includes(LABELS.pending.name)) {
    core.info("La solicitud no está pendiente; se ignora el comando.");
    return;
  }
  if (!op) return fail(`La operación \`${payload.operation}\` ya no existe en el catálogo.`);
  if (!op.approvers || !(await isApprover(op.approvers, actor))) {
    await comment(`@${actor} solo los miembros de \`@${owner}/${op.approvers ?? "—"}\` pueden aprobar o rechazar.`);
    return;
  }
  if (command === "/reject") {
    const reason = context.payload.comment.body.trim().slice("/reject".length).trim();
    await setStatus("rejected");
    await comment(`### 🛑 Rechazada por @${actor}${reason ? `\n\n> ${reason}` : ""}`);
    await close("not_planned");
    return;
  }
  if (command !== "/approve") return;
  if (actor === requester && !op.allow_self_approval) {
    await comment(`@${actor} no puedes aprobar tu propia solicitud. Pide a otro miembro de \`@${owner}/${op.approvers}\`.`);
    return;
  }
  // Re-validate: the catalog may have changed since the request was opened.
  const errors = validate(op, payload.inputs);
  if (errors.length) return fail(errors.map((e) => `- ${e}`).join("\n"));
  await setStatus("approved", [`op:${op.id}`]);
  await dispatch(actor);
};
