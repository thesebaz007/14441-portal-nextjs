import type { Operation } from "./github/types";

/* Pure helpers shared by the portal. The workflow script in
   .github/issueops/issueops.cjs applies the same rules on the GitHub side. */

export type OpsPayload = {
  operation: string;
  requested_by: string;
  inputs: Record<string, string>;
};

export function parsePayload(body: string): OpsPayload | null {
  const m = body.match(/```json issueops\s*\n([\s\S]*?)\n```/);
  if (!m) return null;
  try {
    const p = JSON.parse(m[1]) as OpsPayload;
    if (!p || typeof p.operation !== "string" || typeof p.inputs !== "object" || Array.isArray(p.inputs)) return null;
    return p;
  } catch {
    return null;
  }
}

/** Field errors keyed by field id; empty when the values are valid. */
export function validateInputs(op: Operation, values: Record<string, string>) {
  const errors: Record<string, string> = {};
  for (const f of op.fields) {
    const v = values[f.id] ?? "";
    if (!v) {
      if (f.required) errors[f.id] = "Obligatorio";
      continue;
    }
    if (v.length > 200) errors[f.id] = "Demasiado largo";
    else if (f.type === "environment" && op.environments && !op.environments.includes(v)) errors[f.id] = "Ambiente no permitido";
    else if (f.type === "select" && f.options && !f.options.map(String).includes(v)) errors[f.id] = "Opción no válida";
    else if (f.pattern && !new RegExp(f.pattern).test(v)) errors[f.id] = `Formato esperado: ${f.placeholder ?? f.pattern}`;
  }
  return errors;
}

export function needsApproval(op: Operation, inputs: Record<string, string>) {
  if (Array.isArray(op.approval_required_for)) return op.approval_required_for.includes(inputs.environment);
  return Boolean(op.approvers);
}
