import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import YAML from "yaml";
import { config } from "@/lib/config";
import { parsePayload, targetRepos } from "@/lib/issueops";
import { environmentVersions, runVersion } from "@/lib/pipelines";
import { daysSince } from "@/lib/utils";
import { installationOctokit } from "./client";
import * as demo from "./demo";
import type {
  AppPipeline,
  Branch,
  CheckState,
  DocSource,
  Member,
  Operation,
  OpsRequest,
  Overview,
  PipelineRun,
  PullRequest,
  Repo,
  Team,
  WorkflowRun,
} from "./types";

/**
 * Every reader below is cached on the server per tag. Webhooks call
 * revalidateTag(tag) (see app/api/webhooks/github) so changes show up at once;
 * without webhooks the entries refresh by themselves after `revalidate`.
 */
const LIVE = { stale: 15, revalidate: 60, expire: 900 } as const;
const SLOW = { stale: 60, revalidate: 300, expire: 3600 } as const;

export const TAGS = {
  repos: "gh:repos",
  teams: "gh:teams",
  members: "gh:members",
  prs: "gh:prs",
  branches: "gh:branches",
  runs: "gh:runs",
  docs: "gh:docs",
  ops: "gh:ops",
} as const;

type Gql = Awaited<ReturnType<typeof installationOctokit>>["graphql"];
async function gql<T>(query: string, vars: Record<string, unknown> = {}): Promise<T> {
  const o = await installationOctokit();
  return (o.graphql as Gql)<T>(query, vars);
}

/* ------------------------------------------------------------------ repos */

type RepoNode = {
  name: string;
  description: string | null;
  url: string;
  isPrivate: boolean;
  isArchived: boolean;
  pushedAt: string | null;
  primaryLanguage: { name: string; color: string | null } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  defaultBranchRef: { name: string } | null;
  pullRequests: { totalCount: number };
};

export async function getRepos(): Promise<Repo[]> {
  "use cache";
  cacheTag(TAGS.repos);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.repos;

  const repos: Repo[] = [];
  let cursor: string | null = null;
  do {
    const data: {
      organization: {
        repositories: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: RepoNode[] };
      };
    } = await gql(
      `query($org:String!,$cursor:String){ organization(login:$org){
        repositories(first:100, after:$cursor, orderBy:{field:PUSHED_AT, direction:DESC}){
          pageInfo{ hasNextPage endCursor }
          nodes{ name description url isPrivate isArchived pushedAt
            primaryLanguage{ name color }
            repositoryTopics(first:10){ nodes{ topic{ name } } }
            defaultBranchRef{ name }
            pullRequests(states:OPEN){ totalCount } } } } }`,
      { org: c.org, cursor },
    );
    const page = data.organization.repositories;
    for (const n of page.nodes) {
      repos.push({
        name: n.name,
        description: n.description,
        url: n.url,
        isPrivate: n.isPrivate,
        isArchived: n.isArchived,
        pushedAt: n.pushedAt,
        language: n.primaryLanguage,
        topics: n.repositoryTopics.nodes.map((t) => t.topic.name),
        defaultBranch: n.defaultBranchRef?.name ?? null,
        openPrs: n.pullRequests.totalCount,
      });
    }
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);
  return repos;
}

/* ---------------------------------------------------------- org & people */

export async function getOrg(): Promise<Overview["org"]> {
  "use cache";
  cacheTag(TAGS.members);
  cacheLife(SLOW);
  const c = config();
  if (c.demo) return demo.org;
  const data = await gql<{ organization: Overview["org"] }>(
    `query($org:String!){ organization(login:$org){ login name avatarUrl url } }`,
    { org: c.org },
  );
  return data.organization;
}

export async function getMembers(): Promise<Member[]> {
  "use cache";
  cacheTag(TAGS.members);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.members;
  const data = await gql<{
    organization: {
      membersWithRole: {
        edges: { role: Member["role"]; node: { login: string; name: string | null; avatarUrl: string } }[];
      };
    };
  }>(
    `query($org:String!){ organization(login:$org){
      membersWithRole(first:100){ edges{ role node{ login name avatarUrl } } } } }`,
    { org: c.org },
  );
  return data.organization.membersWithRole.edges
    .map((e) => ({ ...e.node, role: e.role }))
    .sort((a, b) => a.login.localeCompare(b.login));
}

export async function getTeams(): Promise<Team[]> {
  "use cache";
  cacheTag(TAGS.teams);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.teams;
  const data = await gql<{
    organization: {
      teams: {
        nodes: {
          slug: string;
          name: string;
          description: string | null;
          privacy: Team["privacy"];
          url: string;
          parentTeam: { slug: string } | null;
          members: { nodes: Team["members"] };
          repositories: { totalCount: number };
        }[];
      };
    };
  }>(
    `query($org:String!){ organization(login:$org){ teams(first:100, orderBy:{field:NAME, direction:ASC}){
      nodes{ slug name description privacy url parentTeam{ slug }
        members(first:100, membership:IMMEDIATE){ nodes{ login name avatarUrl } }
        repositories{ totalCount } } } } }`,
    { org: c.org },
  );
  return data.organization.teams.nodes.map((t) => ({
    slug: t.slug,
    name: t.name,
    description: t.description,
    privacy: t.privacy,
    url: t.url,
    parent: t.parentTeam?.slug ?? null,
    members: t.members.nodes,
    repoCount: t.repositories.totalCount,
  }));
}

/* ------------------------------------------------------------ pull requests */

type PrNode = {
  id: string;
  number: number;
  title: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  isDraft: boolean;
  reviewDecision: PullRequest["reviewDecision"];
  additions: number;
  deletions: number;
  headRefName: string;
  baseRefName: string;
  author: { login: string; avatarUrl: string; name?: string | null } | null;
  labels: { nodes: { name: string; color: string }[] };
  reviewRequests: { nodes: { requestedReviewer: { login?: string; slug?: string } | null }[] };
  comments: { totalCount: number };
  commits: { nodes: { commit: { statusCheckRollup: { state: CheckState } | null } }[] };
};

export async function getPullRequests(): Promise<PullRequest[]> {
  "use cache";
  cacheTag(TAGS.prs);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.pullRequests;
  const data = await gql<{
    organization: { repositories: { nodes: { name: string; pullRequests: { nodes: PrNode[] } }[] } };
  }>(
    `query($org:String!){ organization(login:$org){
      repositories(first:100, isArchived:false, orderBy:{field:PUSHED_AT, direction:DESC}){ nodes{ name
        pullRequests(states:OPEN, first:50, orderBy:{field:UPDATED_AT, direction:DESC}){ nodes{
          id number title url createdAt updatedAt isDraft reviewDecision additions deletions
          headRefName baseRefName
          author{ login avatarUrl ... on User{ name } }
          labels(first:8){ nodes{ name color } }
          reviewRequests(first:8){ nodes{ requestedReviewer{ ... on User{ login } ... on Team{ slug } } } }
          comments{ totalCount }
          commits(last:1){ nodes{ commit{ statusCheckRollup{ state } } } } } } } } } }`,
    { org: c.org },
  );
  return data.organization.repositories.nodes
    .flatMap((r) =>
      r.pullRequests.nodes.map<PullRequest>((p) => ({
        id: p.id,
        number: p.number,
        title: p.title,
        url: p.url,
        repo: r.name,
        author: p.author
          ? { login: p.author.login, name: p.author.name ?? null, avatarUrl: p.author.avatarUrl }
          : null,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        isDraft: p.isDraft,
        reviewDecision: p.reviewDecision,
        checks: p.commits.nodes[0]?.commit.statusCheckRollup?.state ?? null,
        additions: p.additions,
        deletions: p.deletions,
        head: p.headRefName,
        base: p.baseRefName,
        labels: p.labels.nodes,
        reviewers: p.reviewRequests.nodes
          .map((n) => n.requestedReviewer?.login ?? n.requestedReviewer?.slug)
          .filter((x): x is string => Boolean(x)),
        comments: p.comments.totalCount,
      })),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/* ----------------------------------------------------------------- branches */

export async function getBranches(): Promise<Branch[]> {
  "use cache";
  cacheTag(TAGS.branches);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.branches();
  const data = await gql<{
    organization: {
      repositories: {
        nodes: {
          name: string;
          defaultBranchRef: { name: string } | null;
          refs: {
            nodes: {
              name: string;
              target: {
                committedDate?: string;
                url?: string;
                author?: { name: string | null; user: { login: string } | null } | null;
              } | null;
              associatedPullRequests: { nodes: { number: number; url: string }[] };
            }[];
          } | null;
        }[];
      };
    };
  }>(
    `query($org:String!){ organization(login:$org){
      repositories(first:50, isArchived:false, orderBy:{field:PUSHED_AT, direction:DESC}){ nodes{ name
        defaultBranchRef{ name }
        refs(refPrefix:"refs/heads/", first:100){ nodes{ name
          target{ ... on Commit{ committedDate url author{ name user{ login } } } }
          associatedPullRequests(states:OPEN, first:1){ nodes{ number url } } } } } } } }`,
    { org: c.org },
  );
  const now = Date.now();
  return data.organization.repositories.nodes.flatMap((r) =>
    (r.refs?.nodes ?? []).map<Branch>((b) => ({
      repo: r.name,
      name: b.name,
      isDefault: b.name === r.defaultBranchRef?.name,
      lastCommitAt: b.target?.committedDate ?? null,
      lastCommitter: b.target?.author?.user?.login ?? b.target?.author?.name ?? null,
      lastCommitUrl: b.target?.url ?? null,
      openPr: b.associatedPullRequests.nodes[0] ?? null,
      ageDays: daysSince(b.target?.committedDate, now),
    })),
  );
}

/* ------------------------------------------------------------ workflow runs */

export async function getRecentRuns(limit = 12): Promise<WorkflowRun[]> {
  "use cache";
  cacheTag(TAGS.runs);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.runs.slice(0, limit);
  const o = await installationOctokit();
  const repos = (await getRepos()).filter((r) => !r.isArchived).slice(0, 10);
  const lists = await Promise.all(
    repos.map(async (r) => {
      try {
        const { data } = await o.rest.actions.listWorkflowRunsForRepo({
          owner: c.org,
          repo: r.name,
          per_page: 5,
        });
        return data.workflow_runs.map<WorkflowRun>((w) => ({
          id: w.id,
          repo: r.name,
          name: w.name ?? "workflow",
          title: w.display_title,
          status: w.status ?? "unknown",
          conclusion: w.conclusion,
          branch: w.head_branch,
          event: w.event,
          actor: w.actor?.login ?? null,
          url: w.html_url,
          createdAt: w.created_at,
        }));
      } catch {
        return [];
      }
    }),
  );
  return lists
    .flat()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/* --------------------------------------------------------------------- docs */

const MD = /\.(md|mdx|markdown)$/i;

function titleFromPath(path: string) {
  const file = path.split("/").pop() ?? path;
  const base = file.replace(MD, "");
  if (/^readme$/i.test(base)) {
    const dir = path.split("/").slice(-2, -1)[0];
    return dir ? dir.replace(/[-_]/g, " ") : "Inicio";
  }
  return base.replace(/^\d+[-_.]\s*/, "").replace(/[-_]/g, " ");
}

export async function getDocSources(): Promise<DocSource[]> {
  "use cache";
  cacheTag(TAGS.docs);
  cacheLife(SLOW);
  const c = config();
  if (c.demo) return demo.docSources;
  const o = await installationOctokit();
  const repos = (await getRepos()).filter((r) => !r.isArchived && r.defaultBranch);
  const sources = await Promise.all(
    repos.map(async (r): Promise<DocSource | null> => {
      const isDocsRepo = r.name === c.wikiRepo || r.topics.includes(c.docsTopic) || /-docs?$/.test(r.name);
      try {
        const { data } = await o.rest.git.getTree({
          owner: c.org,
          repo: r.name,
          tree_sha: r.defaultBranch!,
          recursive: "1",
        });
        const files = data.tree
          .filter((t) => t.type === "blob" && t.path && MD.test(t.path))
          .map((t) => t.path!)
          .filter((p) =>
            isDocsRepo
              ? !p.startsWith(".github/") && !p.includes("node_modules/")
              : /^readme\.md$/i.test(p) || /^docs\//i.test(p),
          )
          .sort((a, b) => {
            const ra = /(^|\/)readme\.md$/i.test(a) ? 0 : 1;
            const rb = /(^|\/)readme\.md$/i.test(b) ? 0 : 1;
            const da = a.split("/").length;
            const db = b.split("/").length;
            return da - db || ra - rb || a.localeCompare(b);
          })
          .map((path) => ({ path, title: titleFromPath(path) }));
        if (!files.length) return null;
        return {
          repo: r.name,
          description: r.description,
          isDocsRepo,
          defaultBranch: r.defaultBranch!,
          files,
        };
      } catch {
        return null; // empty repo or no access
      }
    }),
  );
  return sources
    .filter((s): s is DocSource => s !== null)
    .sort((a, b) => Number(b.isDocsRepo) - Number(a.isDocsRepo) || a.repo.localeCompare(b.repo));
}

export async function getFileText(repo: string, path: string, ref?: string): Promise<string | null> {
  "use cache";
  cacheTag(TAGS.docs, `${TAGS.docs}:${repo}`);
  cacheLife(SLOW);
  const c = config();
  if (c.demo) return demo.docContent(repo, path);
  const o = await installationOctokit();
  try {
    const res = await o.rest.repos.getContent({
      owner: c.org,
      repo,
      path,
      ref,
      mediaType: { format: "raw" },
    });
    return res.data as unknown as string;
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------- issueops */

export const CATALOG_PATH = ".github/issueops/catalog.yml";

export async function getOperations(): Promise<Operation[]> {
  "use cache";
  cacheTag(TAGS.ops);
  cacheLife(SLOW);
  const c = config();
  const text = c.demo ? demo.catalog : await getFileText(c.opsRepo, CATALOG_PATH);
  if (!text) return [];
  const parsed = YAML.parse(text) as { operations?: Operation[] } | null;
  const ops = (parsed?.operations ?? []).filter((op) => op.id && targetRepos(op).length && op.workflow);
  if (c.demo) return ops.map((op) => ({ ...op, available: true, missingIn: [] }));
  const o = await installationOctokit();
  return Promise.all(
    ops.map(async (op) => {
      const repos = targetRepos(op);
      const found = await Promise.all(
        repos.map((repo) =>
          o.rest.actions.getWorkflow({ owner: c.org, repo, workflow_id: op.workflow }).then(
            () => true,
            () => false,
          ),
        ),
      );
      const missingIn = repos.filter((_, i) => !found[i]);
      return { ...op, available: missingIn.length < repos.length, missingIn };
    }),
  );
}

/* -------------------------------------------------------------- pipelines */

const TRAIN_WORKFLOW = "deployment.yml";
const REDEPLOY_WORKFLOW = "deploy-version.yml";

/**
 * Per app: the train (deployment.yml) and redeploy (deploy-version.yml) runs, and from their
 * deploy jobs which version each environment has. Apps = the `repos` of the catalog operation
 * that runs deploy-version.yml.
 */
export async function getPipelines(): Promise<AppPipeline[]> {
  "use cache";
  cacheTag(TAGS.runs);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.pipelines;
  const op = (await getOperations()).find((x) => x.workflow === REDEPLOY_WORKFLOW);
  const repos = op ? targetRepos(op) : [];
  const o = await installationOctokit();

  return Promise.all(
    repos.map(async (repo): Promise<AppPipeline> => {
      const list = async (workflow: string) => {
        try {
          const { data } = await o.rest.actions.listWorkflowRuns({ owner: c.org, repo, workflow_id: workflow, per_page: 10 });
          return data.workflow_runs;
        } catch {
          return []; // the workflow does not exist (yet) in this repo
        }
      };
      const raw = [...(await list(TRAIN_WORKFLOW)), ...(await list(REDEPLOY_WORKFLOW))]
        .filter((w) => w.event !== "push") // push to main = tag job, not a deploy
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      const runs: PipelineRun[] = [];
      for (const [i, w] of raw.slice(0, 12).entries()) {
        let jobs: PipelineRun["jobs"] = [];
        // Job details only for the newest runs: enough to find the version of each environment.
        if (i < 8) {
          try {
            const { data } = await o.rest.actions.listJobsForWorkflowRun({ owner: c.org, repo, run_id: w.id, per_page: 50 });
            jobs = data.jobs.map((j) => ({ name: j.name, status: j.status, conclusion: j.conclusion, completedAt: j.completed_at ?? null }));
          } catch {
            jobs = [];
          }
        }
        runs.push({
          id: w.id,
          kind: w.path.endsWith(REDEPLOY_WORKFLOW) ? "redeploy" : "train",
          title: w.display_title,
          branch: w.head_branch,
          version: runVersion(w.head_branch, w.display_title),
          status: w.status ?? "unknown",
          conclusion: w.conclusion,
          actor: w.actor?.login ?? null,
          url: w.html_url,
          createdAt: w.created_at,
          jobs,
        });
      }
      return { repo, environments: environmentVersions(runs), runs };
    }),
  );
}

const STATUS = ["dispatched", "failed", "rejected", "approved", "pending"] as const;

export async function getOpsRequests(): Promise<OpsRequest[]> {
  "use cache";
  cacheTag(TAGS.ops);
  cacheLife(LIVE);
  const c = config();
  if (c.demo) return demo.opsRequests;
  const o = await installationOctokit();
  const { data } = await o.rest.issues.listForRepo({
    owner: c.org,
    repo: c.opsRepo,
    labels: "issueops",
    state: "all",
    per_page: 50,
    sort: "created",
    direction: "desc",
  });
  return data
    .filter((i) => !i.pull_request)
    .map<OpsRequest>((i) => {
      const labels = i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? "")));
      const status = STATUS.find((s) => labels.includes(`issueops:${s}`)) ?? "new";
      const payload = parsePayload(i.body ?? "");
      return {
        number: i.number,
        title: i.title,
        url: i.html_url,
        state: i.state as OpsRequest["state"],
        operation: payload?.operation ?? labels.find((l) => l.startsWith("op:"))?.slice(3) ?? null,
        status,
        environment: (payload?.inputs?.environment as string | undefined) ?? null,
        requester: payload?.requested_by ?? i.user?.login ?? null,
        createdAt: i.created_at,
        updatedAt: i.updated_at,
        comments: i.comments,
      };
    });
}
