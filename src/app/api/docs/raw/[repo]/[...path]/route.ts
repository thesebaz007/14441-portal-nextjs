import { installationOctokit } from "@/lib/github/client";
import { config } from "@/lib/config";

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
};

/** Serves images referenced by markdown, read with the App token. Images only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/docs/raw/[repo]/[...path]">) {
  const { repo, path } = await ctx.params;
  const c = config();
  const file = path.map(decodeURIComponent).join("/");
  const ext = file.split(".").pop()?.toLowerCase() ?? "";
  const type = TYPES[ext];
  if (!type || c.demo || !/^[\w.-]+$/.test(repo)) return new Response("Not found", { status: 404 });

  const o = await installationOctokit();
  const { token } = (await o.auth({ type: "installation" })) as { token: string };
  const res = await fetch(
    `https://api.github.com/repos/${c.org}/${repo}/contents/${file.split("/").map(encodeURIComponent).join("/")}`,
    { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw" }, cache: "no-store" },
  );
  if (!res.ok) return new Response("Not found", { status: 404 });
  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      // SVGs can carry scripts: never let them run in the portal's origin.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
