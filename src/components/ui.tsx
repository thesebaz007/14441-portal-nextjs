import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-aqua-400/80">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("glass rounded-2xl", className)} {...props} />;
}

export function CardHeader({
  title,
  icon,
  action,
  className,
}: {
  title: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-b border-line px-5 py-3.5", className)}>
      <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
        {icon && <span className="text-aqua-400">{icon}</span>}
        {title}
      </h2>
      {action}
    </div>
  );
}

const tones = {
  neutral: "bg-surface-3/70 text-fg-muted ring-line-strong",
  aqua: "bg-aqua-400/10 text-aqua-300 ring-aqua-400/25",
  ok: "bg-ok/10 text-ok ring-ok/25",
  warn: "bg-warn/10 text-warn ring-warn/25",
  bad: "bg-bad/10 text-bad ring-bad/25",
  info: "bg-info/10 text-info ring-info/25",
  violet: "bg-violet/10 text-violet ring-violet/25",
} as const;
export type Tone = keyof typeof tones;

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Avatar({
  src,
  login,
  size = 24,
  className,
}: {
  src?: string | null;
  login: string;
  size?: number;
  className?: string;
}) {
  const cls = cn("shrink-0 rounded-full ring-2 ring-bg", className);
  if (!src) {
    const hue = [...login].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
    return (
      <span
        aria-label={login}
        title={login}
        className={cn(cls, "inline-grid place-items-center font-semibold text-bg")}
        style={{
          width: size,
          height: size,
          fontSize: size * 0.42,
          background: `linear-gradient(135deg, hsl(${(hue % 60) + 160} 80% 62%), hsl(${(hue % 40) + 185} 85% 45%))`,
        }}
      >
        {login.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  const sized = src.includes("avatars.githubusercontent.com")
    ? `${src}${src.includes("?") ? "&" : "?"}s=${size * 2}`
    : src;
  return <Image src={sized} alt={login} title={login} width={size} height={size} className={cls} unoptimized />;
}

export function AvatarStack({
  people,
  max = 5,
  size = 26,
}: {
  people: { login: string; avatarUrl?: string | null }[];
  max?: number;
  size?: number;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((p) => (
        <Avatar key={p.login} src={p.avatarUrl} login={p.login} size={size} />
      ))}
      {rest > 0 && (
        <span
          className="inline-grid place-items-center rounded-full bg-surface-3 text-[10px] font-semibold text-fg-muted ring-2 ring-bg"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

export function Stat({
  label,
  value,
  icon,
  hint,
  href,
  tone = "aqua",
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  hint?: ReactNode;
  href?: string;
  tone?: "aqua" | "warn" | "bad" | "ok" | "violet";
}) {
  const ring = {
    aqua: "text-aqua-300 bg-aqua-400/10 ring-aqua-400/20",
    warn: "text-warn bg-warn/10 ring-warn/20",
    bad: "text-bad bg-bad/10 ring-bad/20",
    ok: "text-ok bg-ok/10 ring-ok/20",
    violet: "text-violet bg-violet/10 ring-violet/20",
  }[tone];
  const body = (
    <Card className="group relative overflow-hidden p-4 transition hover:-translate-y-0.5 hover:shadow-glow">
      <div className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-aqua-400/5 blur-2xl transition group-hover:bg-aqua-400/15" />
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-fg-muted">{label}</p>
        <span className={cn("grid size-8 place-items-center rounded-lg ring-1 ring-inset", ring)}>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-fg">{value}</p>
      {hint && <p className="mt-1 text-xs text-fg-subtle">{hint}</p>}
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-aqua-400/10 text-aqua-300 ring-1 ring-aqua-400/20">
        {icon}
      </div>
      <p className="font-medium text-fg">{title}</p>
      {children && <div className="mt-1.5 max-w-sm text-sm text-fg-muted">{children}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="skeleton size-7 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3" style={{ width: `${70 - (i % 3) * 15}%` }} />
            <div className="skeleton h-2.5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({ cards = 6, className }: { cards?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {Array.from({ length: cards }, (_, i) => (
        <Card key={i} className="h-36 p-5">
          <div className="skeleton mb-3 h-4 w-1/2" />
          <div className="skeleton mb-2 h-3 w-5/6" />
          <div className="skeleton h-3 w-2/3" />
        </Card>
      ))}
    </div>
  );
}

export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={className}>
      {children}
    </a>
  );
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "ghost" | "danger" }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" &&
          "bg-gradient-to-r from-aqua-400 to-teal-glow text-bg shadow-glow hover:brightness-110",
        variant === "ghost" && "bg-surface-3/60 text-fg ring-1 ring-line-strong hover:bg-surface-3",
        variant === "danger" && "bg-bad/15 text-bad ring-1 ring-bad/30 hover:bg-bad/25",
        className,
      )}
      {...props}
    />
  );
}

export const linkButton = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium bg-gradient-to-r from-aqua-400 to-teal-glow text-bg shadow-glow hover:brightness-110 transition",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium bg-surface-3/60 text-fg ring-1 ring-line-strong hover:bg-surface-3 transition",
};
