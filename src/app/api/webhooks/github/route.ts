import { revalidateTag } from "next/cache";
import { verifyWebhook } from "@/lib/github/client";
import { TAGS } from "@/lib/github/queries";

/** Which cached views each GitHub event makes stale. */
const EVENT_TAGS: Record<string, string[]> = {
  pull_request: [TAGS.prs, TAGS.repos, TAGS.branches],
  pull_request_review: [TAGS.prs],
  check_suite: [TAGS.prs],
  push: [TAGS.branches, TAGS.repos, TAGS.docs, TAGS.prs],
  create: [TAGS.branches],
  delete: [TAGS.branches],
  repository: [TAGS.repos, TAGS.docs],
  installation_repositories: [TAGS.repos, TAGS.docs, TAGS.branches, TAGS.prs],
  member: [TAGS.members, TAGS.teams],
  membership: [TAGS.teams, TAGS.members],
  organization: [TAGS.members],
  team: [TAGS.teams],
  team_add: [TAGS.teams],
  issues: [TAGS.ops],
  issue_comment: [TAGS.ops],
  workflow_run: [TAGS.runs],
};

export async function POST(req: Request) {
  const body = await req.text();
  if (!(await verifyWebhook(body, req.headers.get("x-hub-signature-256")))) {
    return new Response("invalid signature", { status: 401 });
  }
  const event = req.headers.get("x-github-event") ?? "";
  const tags = EVENT_TAGS[event] ?? [];
  // expire: 0 so the next visit gets fresh data, not a stale copy.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ ok: true, event, revalidated: tags });
}
