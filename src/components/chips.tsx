import Link from "next/link";
import { cn } from "@/lib/utils";

export type Chip = { label: string; href: string; active: boolean; count?: number };

export function Chips({ items }: { items: Chip[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {items.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          scroll={false}
          role="tab"
          aria-selected={c.active}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition",
            c.active
              ? "bg-aqua-400/15 text-aqua-200 ring-aqua-400/35"
              : "text-fg-muted ring-line hover:text-fg hover:ring-line-strong",
          )}
        >
          {c.label}
          {c.count !== undefined && (
            <span className={cn("rounded-full px-1.5 tabular-nums", c.active ? "bg-aqua-400/20" : "bg-surface-3")}>{c.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}

/** Builds an href that changes one search param and keeps the others. */
export function withParam(base: string, current: Record<string, string | undefined>, key: string, value?: string) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) if (v && k !== key) p.set(k, v);
  if (value) p.set(key, value);
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}
