import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Card } from "./ui";

export function DataError({ error, hint }: { error: string; hint?: string }) {
  return (
    <Card className="flex items-start gap-3 border-bad/30 p-5">
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-bad" />
      <div className="min-w-0 text-sm">
        <p className="font-medium text-fg">No se pudo leer GitHub</p>
        {hint && <p className="mt-1 text-fg-muted">{hint}</p>}
        <p className="mt-2 break-words font-mono text-xs text-fg-subtle">{error}</p>
        <Link href="/status" className="mt-3 inline-block text-xs text-aqua-300 hover:underline">
          Ver estado del portal →
        </Link>
      </div>
    </Card>
  );
}
