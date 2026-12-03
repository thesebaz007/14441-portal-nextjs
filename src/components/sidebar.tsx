"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NavGlyph } from "./icons";
import { Logo } from "./logo";
import { NAV } from "./nav";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-0.5" aria-label="Principal">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
              active
                ? "bg-aqua-400/10 text-fg ring-1 ring-inset ring-aqua-400/20"
                : "text-fg-muted hover:bg-surface-3/60 hover:text-fg",
            )}
          >
            {active && (
              <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-aqua-300 to-teal-glow shadow-[0_0_12px_#22d3ee]" />
            )}
            <NavGlyph
              name={item.icon}
              className={cn("size-[18px] transition", active ? "text-aqua-300" : "text-fg-subtle group-hover:text-aqua-300")}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ org }: { org: string }) {
  return (
    <Link href="/" className="flex items-center gap-3 px-2">
      <Logo />
      <div className="leading-tight">
        <p className="text-sm font-semibold text-fg">Engineering Portal</p>
        <p className="text-[11px] text-fg-subtle">{org}</p>
      </div>
    </Link>
  );
}

export function Sidebar({ org, footer }: { org: string; footer?: React.ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/40 px-4 py-5 backdrop-blur-xl lg:flex">
      <Brand org={org} />
      <div className="mt-8 flex-1 overflow-y-auto pl-3">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-fg-subtle">Navegación</p>
        <NavList />
      </div>
      {footer}
    </aside>
  );
}

export function MobileNav({ org }: { org: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        aria-label="Abrir menú"
        onClick={() => setOpen(true)}
        className="grid size-9 place-items-center rounded-xl text-fg-muted ring-1 ring-line-strong hover:text-fg"
      >
        <Menu className="size-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50" key={pathname}>
          <div className="absolute inset-0 bg-bg/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface p-5 animate-fade-up">
            <div className="mb-8 flex items-center justify-between">
              <Brand org={org} />
              <button aria-label="Cerrar menú" onClick={() => setOpen(false)} className="text-fg-muted hover:text-fg">
                <X className="size-5" />
              </button>
            </div>
            <div className="pl-3">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
