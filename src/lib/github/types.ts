export type Person = { login: string; name: string | null; avatarUrl: string };

export type Member = Person & { role: "ADMIN" | "MEMBER" };

export type Team = {
  slug: string;
  name: string;
  description: string | null;
  privacy: "VISIBLE" | "SECRET";
  url: string;
  parent: string | null;
  members: Person[];
  repoCount: number;
};

export type Repo = {
  name: string;
  description: string | null;
  url: string;
  isPrivate: boolean;
  isArchived: boolean;
  pushedAt: string | null;
  language: { name: string; color: string | null } | null;
  topics: string[];
  defaultBranch: string | null;
  openPrs: number;
};

export type CheckState = "SUCCESS" | "FAILURE" | "PENDING" | "ERROR" | "EXPECTED" | null;

export type PullRequest = {
  id: string;
  number: number;
  title: string;
  url: string;
  repo: string;
  author: Person | null;
  createdAt: string;
  updatedAt: string;
  isDraft: boolean;
  reviewDecision: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  checks: CheckState;
  additions: number;
  deletions: number;
  head: string;
  base: string;
  labels: { name: string; color: string }[];
  reviewers: string[];
  comments: number;
};

export type Branch = {
  repo: string;
  name: string;
  isDefault: boolean;
  lastCommitAt: string | null;
  lastCommitter: string | null;
  lastCommitUrl: string | null;
  openPr: { number: number; url: string } | null;
  ageDays: number;
};

export type WorkflowRun = {
  id: number;
  repo: string;
  name: string;
  title: string;
  status: string;
  conclusion: string | null;
  branch: string | null;
  event: string;
  actor: string | null;
  url: string;
  createdAt: string;
};

export type DocFile = { path: string; title: string };

export type DocSource = {
  repo: string;
  description: string | null;
  isDocsRepo: boolean;
  defaultBranch: string;
  files: DocFile[];
};

export type OpsField = {
  id: string;
  label: string;
  type: "text" | "select" | "repo" | "environment";
  required?: boolean;
  options?: string[];
  placeholder?: string;
  pattern?: string;
  help?: string;
};

export type Operation = {
  id: string;
  title: string;
  description: string;
  icon?: string;
  repo: string;
  workflow: string;
  ref?: string;
  environments?: string[];
  approvers?: string;
  approval_required_for?: string[];
  allow_self_approval?: boolean;
  fields: OpsField[];
  /** Filled by the portal: false when the target workflow cannot be found. */
  available?: boolean;
};

export type OpsRequest = {
  number: number;
  title: string;
  url: string;
  state: "open" | "closed";
  operation: string | null;
  status: "pending" | "approved" | "dispatched" | "rejected" | "failed" | "new";
  environment: string | null;
  requester: string | null;
  createdAt: string;
  updatedAt: string;
  comments: number;
};

export type Overview = {
  org: { login: string; name: string | null; avatarUrl: string; url: string };
  counts: {
    repos: number;
    members: number;
    teams: number;
    openPrs: number;
    staleBranches: number;
    docs: number;
  };
  repos: Repo[];
  runs: WorkflowRun[];
};
