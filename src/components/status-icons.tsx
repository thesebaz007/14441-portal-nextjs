import {
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  GitPullRequestDraft,
  GitPullRequestArrow,
  LoaderCircle,
} from "lucide-react";
import type { CheckState, PullRequest } from "@/lib/github/types";
import { Badge } from "./ui";

export function ChecksIcon({ state }: { state: CheckState }) {
  switch (state) {
    case "SUCCESS":
      return <CircleCheck aria-label="Checks OK" className="size-4 text-ok" />;
    case "FAILURE":
    case "ERROR":
      return <CircleX aria-label="Checks fallando" className="size-4 text-bad" />;
    case "PENDING":
    case "EXPECTED":
      return <CircleDot aria-label="Checks en curso" className="size-4 animate-pulse text-warn" />;
    default:
      return <CircleDashed aria-label="Sin checks" className="size-4 text-fg-subtle" />;
  }
}

export function PrIcon({ pr }: { pr: PullRequest }) {
  return pr.isDraft ? (
    <GitPullRequestDraft className="size-[18px] text-fg-subtle" />
  ) : (
    <GitPullRequestArrow className="size-[18px] text-ok" />
  );
}

export function ReviewBadge({ pr }: { pr: PullRequest }) {
  if (pr.isDraft) return <Badge>Borrador</Badge>;
  switch (pr.reviewDecision) {
    case "APPROVED":
      return <Badge tone="ok" dot>Aprobado</Badge>;
    case "CHANGES_REQUESTED":
      return <Badge tone="bad" dot>Cambios pedidos</Badge>;
    case "REVIEW_REQUIRED":
      return <Badge tone="warn" dot>Esperando review</Badge>;
    default:
      return <Badge tone="info" dot>Abierto</Badge>;
  }
}

export function RunBadge({ status, conclusion }: { status: string; conclusion: string | null }) {
  if (status !== "completed") {
    return (
      <Badge tone="warn">
        <LoaderCircle className="size-3 animate-spin" />
        {status === "queued" ? "En cola" : status === "waiting" ? "Esperando aprobación" : "Corriendo"}
      </Badge>
    );
  }
  if (conclusion === "success") return <Badge tone="ok" dot>Éxito</Badge>;
  if (conclusion === "failure") return <Badge tone="bad" dot>Falló</Badge>;
  if (conclusion === "cancelled") return <Badge dot>Cancelado</Badge>;
  return <Badge dot>{conclusion ?? status}</Badge>;
}
