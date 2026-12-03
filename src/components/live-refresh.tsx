"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const INTERVAL = 30_000;

/** Re-renders server data on an interval while the tab is visible. */
export function LiveRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [last, setLast] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      startTransition(() => router.refresh());
      setLast(Date.now());
    };
    const timer = setInterval(refresh, INTERVAL);
    const tick = setInterval(() => setNow(Date.now()), 5_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const secs = Math.max(0, Math.round((now - last) / 1000));
  return (
    <button
      onClick={() => {
        startTransition(() => router.refresh());
        setLast(Date.now());
        setNow(Date.now());
      }}
      title="Actualizar ahora"
      className="group hidden items-center gap-2 rounded-full bg-surface-3/50 px-3 py-1.5 text-xs text-fg-muted ring-1 ring-line hover:text-fg sm:inline-flex"
    >
      <span className="relative flex size-2">
        <span className="size-2 rounded-full bg-teal-glow animate-pulse-ring" />
      </span>
      <span className="font-medium text-teal-glow">En vivo</span>
      <span className="tabular-nums text-fg-subtle">{secs < 5 ? "ahora" : `hace ${secs}s`}</span>
      <RefreshCw className={cn("size-3.5 text-fg-subtle group-hover:text-aqua-300", pending && "animate-spin")} />
    </button>
  );
}
