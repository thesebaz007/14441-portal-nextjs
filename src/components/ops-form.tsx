"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LoaderCircle, Send, ShieldCheck } from "lucide-react";
import type { OpsFormState } from "@/lib/ops-actions";
import type { Operation } from "@/lib/github/types";
import { cn } from "@/lib/utils";

const input =
  "h-10 w-full rounded-xl bg-surface-3/50 px-3 text-sm text-fg outline-none ring-1 ring-line transition placeholder:text-fg-subtle focus:ring-aqua-400/60 aria-[invalid=true]:ring-bad/60";

export function OpsForm({
  op,
  repos,
  initial,
  action,
}: {
  op: Operation;
  repos: string[];
  /** Prefilled values (e.g. from the Pipelines page); only known field ids are used. */
  initial?: Record<string, string>;
  action: (state: OpsFormState, form: FormData) => Promise<OpsFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, initial ? { values: initial } : {});
  const v = state.values ?? {};
  return (
    <form action={formAction} className="space-y-5">
      {op.fields.map((f) => {
        const err = state.fieldErrors?.[f.id];
        const options =
          f.type === "environment" ? (op.environments ?? ["dev", "qa", "prod"]) : f.type === "repo" ? (op.repos ?? repos) : f.options;
        return (
          <div key={f.id}>
            <label htmlFor={f.id} className="mb-1.5 flex items-center gap-1 text-sm font-medium text-fg">
              {f.label}
              {f.required && <span className="text-aqua-400">*</span>}
            </label>
            {f.type === "environment" && options ? (
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {options.map((o) => {
                  const gated = op.approval_required_for ? op.approval_required_for.includes(o) : Boolean(op.approvers);
                  return (
                    <label key={o} className="cursor-pointer">
                      <input type="radio" name={f.id} value={o} defaultChecked={v[f.id] === o} className="peer sr-only" />
                      <span
                        className={cn(
                          "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm ring-1 ring-line transition",
                          "text-fg-muted hover:text-fg peer-checked:bg-aqua-400/15 peer-checked:text-aqua-100 peer-checked:ring-aqua-400/50",
                          "peer-focus-visible:outline-2 peer-focus-visible:outline-aqua-400",
                        )}
                      >
                        <span className={cn("size-2 rounded-full", o === "prod" ? "bg-bad" : o === "qa" ? "bg-warn" : "bg-ok")} />
                        {o}
                        {gated && <ShieldCheck aria-label="Requiere aprobación" className="size-3.5 text-fg-subtle" />}
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : options ? (
              <select id={f.id} name={f.id} defaultValue={v[f.id] ?? ""} aria-invalid={!!err} className={input}>
                <option value="">Selecciona…</option>
                {options.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input id={f.id} name={f.id} defaultValue={v[f.id]} placeholder={f.placeholder} aria-invalid={!!err} className={cn(input, "font-mono")} autoComplete="off" />
            )}
            {err ? (
              <p className="mt-1.5 text-xs text-bad">{err}</p>
            ) : (
              f.help && <p className="mt-1.5 text-xs text-fg-subtle">{f.help}</p>
            )}
          </div>
        );
      })}
      <div>
        <label htmlFor="__reason" className="mb-1.5 block text-sm font-medium text-fg">Motivo</label>
        <textarea
          id="__reason"
          name="__reason"
          rows={3}
          maxLength={500}
          defaultValue={v.__reason}
          placeholder="Contexto para quien aprueba (opcional)"
          className={cn(input, "h-auto py-2.5")}
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad ring-1 ring-bad/30">{state.error}</p>
      )}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Link href="/ops" className="text-sm text-fg-muted hover:text-fg">Cancelar</Link>
        <button
          disabled={pending || op.available === false}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-aqua-400 to-teal-glow px-4 py-2 text-sm font-medium text-bg shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
          Crear solicitud
        </button>
      </div>
    </form>
  );
}
