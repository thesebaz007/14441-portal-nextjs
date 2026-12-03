"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, FolderGit2, Search, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { NavGlyph } from "./icons";
import { NAV, type NavIcon } from "./nav";

export type PaletteItem = { label: string; href: string; group: "repo" | "doc"; hint?: string };

const OPEN_EVENT = "portal:open-palette";

export function openPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function SearchTrigger() {
  return (
    <button
      onClick={openPalette}
      className="flex w-full max-w-md items-center gap-2.5 rounded-xl bg-surface-3/50 px-3 py-2 text-sm text-fg-subtle ring-1 ring-line transition hover:text-fg-muted hover:ring-line-strong"
    >
      <Search className="size-4" />
      <span className="flex-1 text-left">Buscar repos, docs, vistas…</span>
      <kbd className="hidden rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-muted ring-1 ring-line sm:inline">
        Ctrl K
      </kbd>
    </button>
  );
}

export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const all = useMemo(
    () => [
      ...NAV.map((n) => ({
        label: n.label as string,
        href: n.href as string,
        group: "view" as PaletteItem["group"] | "view",
        hint: undefined as string | undefined,
        icon: n.icon as NavIcon | undefined,
      })),
      ...items.map((i) => ({ ...i, hint: i.hint, icon: undefined as NavIcon | undefined })),
    ],
    [items],
  );
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term
      ? all.filter((i) => `${i.label} ${i.hint ?? ""}`.toLowerCase().includes(term))
      : all;
    return list.slice(0, 40);
  }, [all, q]);

  const close = useCallback(() => {
    setOpen(false);
    setQ("");
    setActive(0);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") close();
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, [close]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  if (!open) return null;

  const go = (href: string) => {
    close();
    router.push(href);
  };
  const groupIcon: Record<string, LucideIcon> = { repo: FolderGit2, doc: BookOpen };
  const groupLabel: Record<string, string> = { view: "Vista", repo: "Repositorio", doc: "Documento" };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Buscar">
      <div className="absolute inset-0 bg-bg/70 backdrop-blur-sm" onClick={close} />
      <div className="glass relative w-full max-w-xl overflow-hidden rounded-2xl shadow-glow animate-fade-up">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-aqua-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && results[active]) {
                go(results[active].href);
              }
            }}
            placeholder="¿A dónde quieres ir?"
            className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
          />
          <kbd className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg-muted ring-1 ring-line">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-fg-subtle">Sin resultados</li>}
          {results.map((r, i) => {
            const Icon = r.group === "view" ? null : groupIcon[r.group];
            return (
              <li key={`${r.group}:${r.href}`} role="option" aria-selected={i === active}>
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r.href)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm",
                    i === active ? "bg-aqua-400/10 text-fg" : "text-fg-muted",
                  )}
                >
                  <span className="grid size-7 place-items-center rounded-lg bg-surface-3 text-aqua-300 ring-1 ring-line">
                    {r.icon ? <NavGlyph name={r.icon} className="size-4" /> : Icon ? <Icon className="size-4" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{r.label}</span>
                    {r.hint && <span className="block truncate text-xs text-fg-subtle">{r.hint}</span>}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-fg-subtle">{groupLabel[r.group]}</span>
                  {i === active && <ArrowRight className="size-3.5 text-aqua-300" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
