import { test } from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "./markdown.ts";

const ctx = { org: "acme", repo: "engineering-docs", path: "guides/intro.md", branch: "main" };

test("strips scripts, event handlers and javascript: links", async () => {
  const { html } = await renderMarkdown(
    '<script>alert(1)</script>\n\n<img src="x.png" onerror="alert(1)">\n\n[x](javascript:alert(1))\n\n<a href="#" onclick="alert(1)">y</a>',
    ctx,
  );
  assert.doesNotMatch(html, /<script|onerror|onclick|javascript:/i);
});

test("relative .md links stay in the portal, other files go to GitHub", async () => {
  const { html } = await renderMarkdown("[a](../runbooks/rollback.md#pasos) [b](./diagram.drawio)", ctx);
  assert.match(html, /href="\/docs\/engineering-docs\/runbooks\/rollback\.md#pasos"/);
  assert.match(html, /href="https:\/\/github\.com\/acme\/engineering-docs\/blob\/main\/guides\/diagram\.drawio"/);
});

test("linkBase sends wiki links to the wiki route", async () => {
  const { html } = await renderMarkdown("[r](../runbooks/rollback.md)", { ...ctx, linkBase: "/wiki" });
  assert.match(html, /href="\/wiki\/runbooks\/rollback\.md"/);
});

test("relative images go through the raw proxy", async () => {
  const { html } = await renderMarkdown("![d](img/flow.png)", ctx);
  assert.match(html, /src="\/api\/docs\/raw\/engineering-docs\/guides\/img\/flow\.png"/);
});

test("alerts, mermaid, headings and tables", async () => {
  const md = "# Título\n\n## Uno\n\n### Dos\n\n> [!WARNING]\n> Cuidado\n\n```mermaid\nflowchart LR\n  A-->B\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n";
  const doc = await renderMarkdown(md, ctx);
  assert.equal(doc.title, "Título");
  assert.deepEqual(doc.headings.map((h) => [h.id, h.depth]), [["uno", 2], ["dos", 3]]);
  assert.match(doc.html, /class="alert alert-warning"/);
  assert.match(doc.html, /<div class="mermaid">flowchart LR/);
  assert.match(doc.html, /<div class="table-wrap"><table>/);
});
