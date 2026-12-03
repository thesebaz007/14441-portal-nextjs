import type { Element, Root as HastRoot } from "hast";
import { toString } from "hast-util-to-string";
import type { Root as MdRoot } from "mdast";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

export type Heading = { id: string; text: string; depth: 2 | 3 };
export type RenderedDoc = { html: string; headings: Heading[]; title: string | null };

/** linkBase: where relative .md links point inside the portal (default /docs/<repo>). */
type Ctx = { org: string; repo: string; path: string; branch: string; linkBase?: string };

/* --------------------------------------------------------------- helpers */

function walk(node: { children?: unknown[] }, fn: (n: Element, parent: { children: unknown[] }) => void) {
  for (const child of (node.children ?? []) as (Element | { type: string })[]) {
    if (child.type === "element") {
      fn(child as Element, node as { children: unknown[] });
      walk(child as Element, fn);
    } else if ("children" in child) {
      walk(child as { children?: unknown[] }, fn);
    }
  }
}

function resolvePath(fromFile: string, target: string) {
  const base = target.startsWith("/") ? [] : fromFile.split("/").slice(0, -1);
  for (const part of target.replace(/^\//, "").split("/")) {
    if (part === "..") base.pop();
    else if (part && part !== ".") base.push(part);
  }
  return base.join("/");
}

const isExternal = (url: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);

/* ---------------------------------------------------------------- plugins */

/** ```mermaid blocks become <div class="mermaid"> that the browser renders. */
function remarkMermaid() {
  return (tree: MdRoot) => {
    const visit = (node: { children?: unknown[] }) => {
      node.children = node.children?.map((child) => {
        const c = child as { type: string; lang?: string; value?: string; children?: unknown[] };
        if (c.type === "code" && c.lang === "mermaid") {
          return {
            type: "mermaid",
            data: {
              hName: "div",
              hProperties: { className: ["mermaid"] },
              hChildren: [{ type: "text", value: c.value ?? "" }],
            },
          };
        }
        if (c.children) visit(c);
        return c;
      });
    };
    visit(tree as { children?: unknown[] });
  };
}

const ALERTS: Record<string, string> = {
  NOTE: "Nota",
  TIP: "Consejo",
  IMPORTANT: "Importante",
  WARNING: "Advertencia",
  CAUTION: "Precaución",
};

/** GitHub alerts: > [!NOTE] ... */
function rehypeAlerts() {
  return (tree: HastRoot) => {
    walk(tree, (el) => {
      if (el.tagName !== "blockquote") return;
      const p = el.children.find((c): c is Element => c.type === "element" && c.tagName === "p");
      const first = p?.children[0];
      if (!p || first?.type !== "text") return;
      const m = first.value.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*\n?/i);
      if (!m) return;
      const kind = m[1].toUpperCase();
      first.value = first.value.slice(m[0].length);
      if (!first.value.trim() && p.children.length === 1) {
        el.children = el.children.filter((c) => c !== p);
      }
      el.tagName = "div";
      el.properties = { className: ["alert", `alert-${kind.toLowerCase()}`], role: "note" };
      el.children.unshift({
        type: "element",
        tagName: "p",
        properties: { className: ["alert-title"] },
        children: [{ type: "text", value: ALERTS[kind] }],
      });
    });
  };
}

/** Relative links to .md stay in the portal; images go through the raw proxy. */
function rehypeRepoLinks(ctx: Ctx) {
  return () => (tree: HastRoot) => {
    walk(tree, (el) => {
      if (el.tagName === "a" && typeof el.properties.href === "string") {
        const href = el.properties.href;
        if (isExternal(href)) {
          if (/^https?:/i.test(href)) {
            el.properties.target = "_blank";
            el.properties.rel = ["noreferrer", "noopener"];
          }
          return;
        }
        const [pathPart, hash] = href.split("#");
        const target = resolvePath(ctx.path, decodeURIComponent(pathPart));
        el.properties.href = /\.(md|mdx|markdown)$/i.test(target)
          ? `${ctx.linkBase ?? `/docs/${ctx.repo}`}/${target}${hash ? `#${hash}` : ""}`
          : `https://github.com/${ctx.org}/${ctx.repo}/blob/${ctx.branch}/${target}`;
      }
      if (el.tagName === "img" && typeof el.properties.src === "string") {
        const src = el.properties.src;
        if (!isExternal(src)) {
          el.properties.src = `/api/docs/raw/${ctx.repo}/${resolvePath(ctx.path, decodeURIComponent(src))}`;
        }
        el.properties.loading = "lazy";
      }
    });
  };
}

/** Tables scroll sideways inside their own box instead of stretching the page. */
function rehypeTableWrap() {
  return (tree: HastRoot) => {
    const visit = (node: { children?: unknown[] }) => {
      node.children = node.children?.map((child) => {
        const c = child as Element;
        if (c.type === "element" && c.tagName === "table") {
          return { type: "element", tagName: "div", properties: { className: ["table-wrap"] }, children: [c] };
        }
        if ("children" in (c as object)) visit(c as { children?: unknown[] });
        return c;
      });
    };
    visit(tree as { children?: unknown[] });
  };
}

function rehypeCollect(out: { headings: Heading[]; title: string | null }) {
  return () => (tree: HastRoot) => {
    walk(tree, (el) => {
      if (el.tagName === "h1" && !out.title) out.title = toString(el).trim();
      if ((el.tagName === "h2" || el.tagName === "h3") && typeof el.properties.id === "string") {
        out.headings.push({
          id: el.properties.id,
          text: toString(el).trim(),
          depth: el.tagName === "h2" ? 2 : 3,
        });
      }
    });
  };
}

const schema: SanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: "",
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div ?? []), ["className", "mermaid"]],
    code: [...(defaultSchema.attributes?.code ?? []), ["className", /^language-./]],
    img: [...(defaultSchema.attributes?.img ?? []), "align", "width", "height"],
    p: [...(defaultSchema.attributes?.p ?? []), "align"],
  },
};

/* ------------------------------------------------------------------ main */

export async function renderMarkdown(source: string, ctx: Ctx): Promise<RenderedDoc> {
  const out: { headings: Heading[]; title: string | null } = { headings: [], title: null };
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMermaid)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, schema)
    .use(rehypeAlerts)
    .use(rehypeTableWrap)
    .use(rehypeRepoLinks(ctx))
    .use(rehypeSlug)
    .use(rehypeAutolinkHeadings, {
      behavior: "wrap",
      properties: { className: ["heading-anchor"] },
    })
    .use(rehypeCollect(out))
    .use(rehypePrettyCode, {
      theme: "github-dark-dimmed",
      keepBackground: false,
      defaultLang: "plaintext",
    })
    .use(rehypeStringify)
    .process(source);
  return { html: String(file), ...out };
}

