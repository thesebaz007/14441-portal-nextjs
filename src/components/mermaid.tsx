"use client";

import { useEffect } from "react";

/** Renders every <div class="mermaid"> in the article with the portal palette. */
export function MermaidBlocks({ hash }: { hash: string }) {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".markdown .mermaid:not([data-rendered])"));
    if (!nodes.length) return;
    let cancelled = false;
    (async () => {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        fontFamily: "var(--font-geist-sans)",
        themeVariables: {
          darkMode: true,
          background: "#050d13",
          primaryColor: "#0c1923",
          primaryBorderColor: "#22d3ee",
          primaryTextColor: "#e4f3f7",
          secondaryColor: "#11222e",
          tertiaryColor: "#08121a",
          lineColor: "#2dd4bf",
          textColor: "#c9dde4",
          noteBkgColor: "#11222e",
          noteTextColor: "#e4f3f7",
        },
      });
      for (const [i, node] of nodes.entries()) {
        if (cancelled) return;
        const code = node.textContent ?? "";
        try {
          const { svg } = await mermaid.render(`mmd-${hash}-${i}`, code);
          node.innerHTML = svg;
          node.dataset.rendered = "true";
        } catch {
          node.dataset.rendered = "error";
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hash]);
  return null;
}
