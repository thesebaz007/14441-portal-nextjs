"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { LoaderCircle, Search } from "lucide-react";

/** Text filter kept in the URL (?q=) so views can be shared. */
export function FilterInput({ placeholder = "Filtrar…", param = "q" }: { placeholder?: string; param?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get(param) ?? "");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const current = params.get(param) ?? "";
    if (value === current) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (value) next.set(param, value);
      else next.delete(param);
      startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
    }, 250);
    return () => clearTimeout(t);
  }, [value, params, param, pathname, router]);

  return (
    <label className="relative flex w-full items-center sm:w-72">
      {pending ? (
        <LoaderCircle className="absolute left-3 size-4 animate-spin text-aqua-400" />
      ) : (
        <Search className="absolute left-3 size-4 text-fg-subtle" />
      )}
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-xl bg-surface-3/50 pl-9 pr-3 text-sm text-fg outline-none ring-1 ring-line transition placeholder:text-fg-subtle focus:ring-aqua-400/50"
      />
    </label>
  );
}
