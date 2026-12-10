import "server-only";
import { environmentVersions } from "@/lib/pipelines";
import { daysSince } from "@/lib/utils";
import type {
  AppPipeline,
  Branch,
  DocSource,
  Member,
  OpsRequest,
  Overview,
  PipelineJob,
  PipelineRun,
  PullRequest,
  Repo,
  Team,
  WorkflowRun,
} from "./types";

/* Sample data for PORTAL_DEMO=1. Never used when a GitHub App is configured. */

const ago = (days: number, hours = 0) =>
  new Date(Date.now() - (days * 24 + hours) * 3600_000).toISOString();
const av = (seed: string) => `https://avatars.githubusercontent.com/u/${seed}?v=4`;
const ORG = "thesebaz007";

export const org: Overview["org"] = {
  login: ORG,
  name: "The Sebaz 007",
  avatarUrl: "",
  url: `https://github.com/${ORG}`,
};

const people = {
  seb: { login: "sebaz07", name: "Sebastian", avatarUrl: av("105817676") },
  ana: { login: "ana-dev", name: "Ana Torres", avatarUrl: "" },
  luis: { login: "luis-ops", name: "Luis Gómez", avatarUrl: "" },
  marta: { login: "marta-qa", name: "Marta Ruiz", avatarUrl: "" },
  dani: { login: "dani-sec", name: "Daniel Pérez", avatarUrl: "" },
};

export const members: Member[] = [
  { ...people.ana, role: "MEMBER" },
  { ...people.dani, role: "MEMBER" },
  { ...people.luis, role: "ADMIN" },
  { ...people.marta, role: "MEMBER" },
  { ...people.seb, role: "ADMIN" },
];

export const teams: Team[] = [
  {
    slug: "platform",
    name: "Platform",
    description: "Plantillas DevSecOps, runners y pipelines estándar.",
    privacy: "VISIBLE",
    url: `https://github.com/orgs/${ORG}/teams/platform`,
    parent: null,
    members: [people.seb, people.luis],
    repoCount: 3,
  },
  {
    slug: "platform-approvers",
    name: "Platform approvers",
    description: "Aprueban operaciones IssueOps hacia qa y prod.",
    privacy: "VISIBLE",
    url: `https://github.com/orgs/${ORG}/teams/platform-approvers`,
    parent: "platform",
    members: [people.seb],
    repoCount: 1,
  },
  {
    slug: "backend",
    name: "Backend",
    description: "APIs .NET y servicios de integración.",
    privacy: "VISIBLE",
    url: `https://github.com/orgs/${ORG}/teams/backend`,
    parent: null,
    members: [people.ana, people.dani],
    repoCount: 1,
  },
  {
    slug: "frontend",
    name: "Frontend",
    description: "Portal y aplicaciones Next.js.",
    privacy: "VISIBLE",
    url: `https://github.com/orgs/${ORG}/teams/frontend`,
    parent: null,
    members: [people.marta, people.seb],
    repoCount: 1,
  },
];

export const repos: Repo[] = [
  {
    name: "14441-devsecops-templates",
    description: "Reusable workflows y composite actions del estándar DevSecOps.",
    url: `https://github.com/${ORG}/14441-devsecops-templates`,
    isPrivate: false,
    isArchived: false,
    pushedAt: ago(0, 2),
    language: null,
    topics: ["devsecops", "github-actions"],
    defaultBranch: "main",
    openPrs: 1,
  },
  {
    name: "14441-api-consumer-dotnet",
    description: "API .NET de prueba que consume el pipeline estándar.",
    url: `https://github.com/${ORG}/14441-api-consumer-dotnet`,
    isPrivate: false,
    isArchived: false,
    pushedAt: ago(0, 5),
    language: { name: "C#", color: "#178600" },
    topics: ["dotnet", "consumer"],
    defaultBranch: "main",
    openPrs: 2,
  },
  {
    name: "14441-front-consumer-nextjs",
    description: "Portal de ingeniería: GitHub App, docs e IssueOps.",
    url: `https://github.com/${ORG}/14441-front-consumer-nextjs`,
    isPrivate: false,
    isArchived: false,
    pushedAt: ago(0, 1),
    language: { name: "TypeScript", color: "#3178c6" },
    topics: ["nextjs", "portal"],
    defaultBranch: "main",
    openPrs: 1,
  },
  {
    name: "engineering-docs",
    description: "Guías de ingeniería, runbooks y ADRs.",
    url: `https://github.com/${ORG}/engineering-docs`,
    isPrivate: false,
    isArchived: false,
    pushedAt: ago(3),
    language: null,
    topics: ["docs"],
    defaultBranch: "main",
    openPrs: 0,
  },
];

export const pullRequests: PullRequest[] = [
  {
    id: "pr1",
    number: 12,
    title: "release/v1.2.0: health checks y versión en /version",
    url: `https://github.com/${ORG}/14441-api-consumer-dotnet/pull/12`,
    repo: "14441-api-consumer-dotnet",
    author: people.ana,
    createdAt: ago(1, 3),
    updatedAt: ago(0, 1),
    isDraft: false,
    reviewDecision: "REVIEW_REQUIRED",
    checks: "PENDING",
    additions: 214,
    deletions: 38,
    head: "release/v1.2.0",
    base: "main",
    labels: [{ name: "release", color: "22d3ee" }],
    reviewers: ["platform"],
    comments: 3,
  },
  {
    id: "pr2",
    number: 9,
    title: "feat: parser de vars con traducción de variables predefinidas",
    url: `https://github.com/${ORG}/14441-devsecops-templates/pull/9`,
    repo: "14441-devsecops-templates",
    author: people.seb,
    createdAt: ago(2),
    updatedAt: ago(0, 4),
    isDraft: false,
    reviewDecision: "APPROVED",
    checks: "SUCCESS",
    additions: 402,
    deletions: 12,
    head: "feat/load-vars-translate",
    base: "main",
    labels: [{ name: "enhancement", color: "a2eeef" }],
    reviewers: [],
    comments: 6,
  },
  {
    id: "pr3",
    number: 4,
    title: "feat(portal): vistas de teams, PRs y ramas stale",
    url: `https://github.com/${ORG}/14441-front-consumer-nextjs/pull/4`,
    repo: "14441-front-consumer-nextjs",
    author: people.seb,
    createdAt: ago(0, 6),
    updatedAt: ago(0, 1),
    isDraft: true,
    reviewDecision: null,
    checks: "SUCCESS",
    additions: 1890,
    deletions: 40,
    head: "feat/portal",
    base: "main",
    labels: [{ name: "portal", color: "2dd4bf" }],
    reviewers: ["marta-qa"],
    comments: 0,
  },
  {
    id: "pr4",
    number: 11,
    title: "fix: timeout en pruebas de integración",
    url: `https://github.com/${ORG}/14441-api-consumer-dotnet/pull/11`,
    repo: "14441-api-consumer-dotnet",
    author: people.dani,
    createdAt: ago(9),
    updatedAt: ago(6),
    isDraft: false,
    reviewDecision: "CHANGES_REQUESTED",
    checks: "FAILURE",
    additions: 18,
    deletions: 7,
    head: "fix/integration-timeout",
    base: "main",
    labels: [{ name: "bug", color: "d73a4a" }],
    reviewers: ["ana-dev"],
    comments: 4,
  },
];

const rawBranches: Omit<Branch, "ageDays">[] = [
  ["14441-api-consumer-dotnet", "main", true, 0, "ana-dev", null],
  ["14441-api-consumer-dotnet", "release/v1.2.0", false, 0, "ana-dev", 12],
  ["14441-api-consumer-dotnet", "fix/integration-timeout", false, 6, "dani-sec", 11],
  ["14441-api-consumer-dotnet", "spike/grpc", false, 74, "dani-sec", null],
  ["14441-api-consumer-dotnet", "feature/old-auth", false, 131, "luis-ops", null],
  ["14441-devsecops-templates", "main", true, 0, "sebaz07", null],
  ["14441-devsecops-templates", "feat/load-vars-translate", false, 0, "sebaz07", 9],
  ["14441-devsecops-templates", "experiment/self-hosted-iis", false, 45, "luis-ops", null],
  ["14441-front-consumer-nextjs", "main", true, 0, "sebaz07", null],
  ["14441-front-consumer-nextjs", "feat/portal", false, 0, "sebaz07", 4],
  ["engineering-docs", "main", true, 3, "marta-qa", null],
  ["engineering-docs", "draft/adr-005", false, 38, "marta-qa", null],
].map(([repo, name, isDefault, days, who, pr]) => ({
  repo: repo as string,
  name: name as string,
  isDefault: isDefault as boolean,
  lastCommitAt: ago(days as number, 2),
  lastCommitter: who as string,
  lastCommitUrl: `https://github.com/${ORG}/${repo}/commits/${name}`,
  openPr: pr
    ? { number: pr as number, url: `https://github.com/${ORG}/${repo}/pull/${pr}` }
    : null,
}));

export const branches = (): Branch[] =>
  rawBranches.map((b) => ({ ...b, ageDays: daysSince(b.lastCommitAt) }));

const run = (
  id: number,
  repo: string,
  name: string,
  title: string,
  status: string,
  conclusion: string | null,
  branch: string,
  event: string,
  actor: string,
  hours: number,
): WorkflowRun => ({
  id,
  repo,
  name,
  title,
  status,
  conclusion,
  branch,
  event,
  actor,
  url: `https://github.com/${ORG}/${repo}/actions/runs/${id}`,
  createdAt: ago(0, hours),
});

export const runs: WorkflowRun[] = [
  run(9001, "14441-api-consumer-dotnet", "deployment", "release/v1.2.0", "in_progress", null, "release/v1.2.0", "pull_request", "ana-dev", 0.3),
  run(9002, "14441-front-consumer-nextjs", "deployment", "feat(portal)", "completed", "success", "feat/portal", "pull_request", "sebaz07", 1),
  run(9003, "14441-devsecops-templates", "selftest", "parser de vars", "completed", "success", "feat/load-vars-translate", "pull_request", "sebaz07", 4),
  run(9004, "14441-front-consumer-nextjs", "issueops", "[IssueOps] Desplegar versión · qa", "completed", "success", "main", "issue_comment", "sebaz07", 6),
  run(9005, "14441-api-consumer-dotnet", "deployment", "fix: timeout", "completed", "failure", "fix/integration-timeout", "pull_request", "dani-sec", 30),
  run(9006, "14441-api-consumer-dotnet", "tag-release", "v1.1.0", "completed", "success", "main", "push", "sebaz07", 50),
];

export const docSources: DocSource[] = [
  {
    repo: "engineering-docs",
    description: "Guías de ingeniería, runbooks y ADRs.",
    isDocsRepo: true,
    defaultBranch: "main",
    files: [
      { path: "README.md", title: "Inicio" },
      { path: "guides/onboarding.md", title: "onboarding" },
      { path: "guides/pipeline-standard.md", title: "pipeline standard" },
      { path: "runbooks/rollback.md", title: "rollback" },
      { path: "adr/001-github-actions.md", title: "github actions" },
    ],
  },
  {
    repo: "14441-devsecops-templates",
    description: "Reusable workflows y composite actions del estándar DevSecOps.",
    isDocsRepo: false,
    defaultBranch: "main",
    files: [
      { path: "README.md", title: "Inicio" },
      { path: "docs/consumer-guide.md", title: "consumer guide" },
    ],
  },
];

const DOCS: Record<string, string> = {
  "engineering-docs/README.md": `# Documentación de ingeniería

Bienvenido al hub de documentación de **${ORG}**. Todo lo que ves aquí se lee en vivo desde los repositorios de la organización.

> [!TIP]
> Marca un repositorio con el topic \`docs\` para que aparezca completo en el portal.

## Secciones

| Sección | Contenido |
|---|---|
| [Onboarding](guides/onboarding.md) | Primeros pasos en la org |
| [Estándar de pipelines](guides/pipeline-standard.md) | CI → dev → qa → prod |
| [Rollback](runbooks/rollback.md) | Qué hacer cuando un deploy falla |
| [ADR 001](adr/001-github-actions.md) | Por qué GitHub Actions |

- [x] Plantillas reutilizables
- [x] Portal con GitHub App
- [ ] Migración de libraries de AzDO
`,
  "engineering-docs/guides/pipeline-standard.md": `# Estándar de pipelines

El tren de release se dispara al abrir un PR \`release/vX.Y.Z\` hacia \`main\`.

\`\`\`mermaid
flowchart LR
  PR[PR release/vX.Y.Z] --> CI[CI: build, test, scan]
  CI --> DEV[dev]
  DEV --> QA[qa]
  QA -->|aprobación| PROD[prod]
  PROD --> TAG[tag vX.Y.Z]
\`\`\`

## Consumidor

\`\`\`yaml
name: deployment
on:
  pull_request:
    branches: [main]
jobs:
  deploy:
    if: startsWith(github.head_ref, 'release/')
    uses: ${ORG}/14441-devsecops-templates/.github/workflows/deployment.yml@v1
    with:
      stack: node
\`\`\`

> [!IMPORTANT]
> El artefacto se construye **una sola vez** y se promueve entre ambientes.
`,
  "engineering-docs/guides/onboarding.md": `# Onboarding

1. Pide acceso a la org y a tu team.
2. Clona el repo de tu servicio.
3. Revisa el [estándar de pipelines](pipeline-standard.md).

\`\`\`bash
gh repo clone ${ORG}/14441-api-consumer-dotnet
dotnet test
\`\`\`
`,
  "engineering-docs/runbooks/rollback.md": `# Rollback

> [!WARNING]
> En prod, el rollback requiere aprobación del team \`platform-approvers\`.

Usa la operación **Desplegar versión** del portal con la versión anterior estable.
`,
  "engineering-docs/adr/001-github-actions.md": `# ADR 001: GitHub Actions como orquestador

- **Estado:** aceptado
- **Contexto:** pipelines en Azure DevOps con libraries compartidas por más de 30 repos.
- **Decisión:** migrar a reusable workflows versionados.
`,
  "14441-devsecops-templates/README.md": `# 14441-devsecops-templates

Reusable workflows: \`deployment.yml\`, \`ci.yml\`, \`deploy.yml\`, \`tag-release.yml\`.
`,
  "14441-devsecops-templates/docs/consumer-guide.md": `# Guía del consumidor

Adopta el estándar en menos de 10 minutos.
`,
};

export function docContent(repo: string, path: string) {
  return DOCS[`${repo}/${path}`] ?? null;
}

export const catalog = `operations:
  - id: deploy-version
    title: Desplegar versión
    description: Re-despliega una versión ya liberada (tag vX.Y.Z) en un ambiente, sin recompilar.
    icon: rocket
    repos: [14441-api-consumer-dotnet, 14441-front-consumer-nextjs, 14441-portal-nextjs]
    workflow: deploy-version.yml
    environments: [dev, qa, prod]
    approvers: platform-approvers
    approval_required_for: [qa, prod]
    fields:
      - id: app
        label: App
        type: repo
        required: true
      - id: environment
        label: Ambiente
        type: environment
        required: true
      - id: version
        label: Versión
        type: text
        required: true
        placeholder: v1.2.0
        pattern: "^v\\\\d+\\\\.\\\\d+\\\\.\\\\d+$"
  - id: run-integration
    title: Ejecutar integración
    description: Corre un workflow de integración con parámetros controlados.
    icon: plug
    repo: 14441-devsecops-templates
    workflow: integration.yml
    approvers: platform
    fields:
      - id: target
        label: Sistema
        type: select
        required: true
        options: [sonarqube, jfrog, veracode]
      - id: dry_run
        label: Dry run
        type: select
        options: ["true", "false"]
`;

export const opsRequests: OpsRequest[] = [
  {
    number: 21,
    title: "[IssueOps] Desplegar versión · 14441-api-consumer-dotnet → qa",
    url: `https://github.com/${ORG}/14441-front-consumer-nextjs/issues/21`,
    state: "open",
    operation: "deploy-version",
    status: "pending",
    environment: "qa",
    requester: "ana-dev",
    createdAt: ago(0, 1),
    updatedAt: ago(0, 1),
    comments: 1,
  },
  {
    number: 19,
    title: "[IssueOps] Ejecutar integración · sonarqube",
    url: `https://github.com/${ORG}/14441-front-consumer-nextjs/issues/19`,
    state: "closed",
    operation: "run-integration",
    status: "dispatched",
    environment: null,
    requester: "sebaz07",
    createdAt: ago(0, 7),
    updatedAt: ago(0, 6),
    comments: 2,
  },
  {
    number: 17,
    title: "[IssueOps] Desplegar versión · 14441-api-consumer-dotnet → prod",
    url: `https://github.com/${ORG}/14441-front-consumer-nextjs/issues/17`,
    state: "closed",
    operation: "deploy-version",
    status: "rejected",
    environment: "prod",
    requester: "dani-sec",
    createdAt: ago(2),
    updatedAt: ago(2),
    comments: 3,
  },
];

const job = (env: string, status: string, conclusion: string | null, hours: number): PipelineJob => ({
  name: `deploy / ${env} / deploy`,
  status,
  conclusion,
  completedAt: status === "completed" ? ago(0, hours) : null,
});

const pipeRun = (
  repo: string,
  id: number,
  kind: PipelineRun["kind"],
  version: string,
  env: string | null,
  hours: number,
  jobs: PipelineJob[],
  status = "completed",
  conclusion: string | null = "success",
): PipelineRun => ({
  id,
  kind,
  title: kind === "train" ? `Release ${version}` : `deploy ${version} → ${env}`,
  branch: kind === "train" ? `release/${version}` : "main",
  version,
  status,
  conclusion,
  actor: kind === "train" ? "sebaz07" : "ana-dev",
  url: `https://github.com/${ORG}/${repo}/actions/runs/${id}`,
  createdAt: ago(0, hours),
  jobs,
});

const pipe = (repo: string, runs: PipelineRun[]): AppPipeline => ({ repo, environments: environmentVersions(runs), runs });

export const pipelines: AppPipeline[] = [
  pipe("14441-api-consumer-dotnet", [
    pipeRun("14441-api-consumer-dotnet", 9101, "train", "v1.3.0", null, 0.5,
      [job("dev", "completed", "success", 0.4), job("qa", "completed", "success", 0.3), job("prod", "waiting", null, 0)],
      "waiting", null),
    pipeRun("14441-api-consumer-dotnet", 9102, "redeploy", "v1.1.0", "qa", 20, [job("qa", "completed", "success", 19.8)]),
    pipeRun("14441-api-consumer-dotnet", 9103, "train", "v1.2.0", null, 70,
      [job("dev", "completed", "success", 69), job("qa", "completed", "success", 68), job("prod", "completed", "success", 60)]),
  ]),
  pipe("14441-front-consumer-nextjs", [
    pipeRun("14441-front-consumer-nextjs", 9201, "train", "v0.4.0", null, 30,
      [job("dev", "completed", "success", 29), job("qa", "completed", "failure", 28)], "completed", "failure"),
    pipeRun("14441-front-consumer-nextjs", 9202, "train", "v0.3.0", null, 120,
      [job("dev", "completed", "success", 119), job("qa", "completed", "success", 118), job("prod", "completed", "success", 110)]),
  ]),
  pipe("14441-portal-nextjs", [
    pipeRun("14441-portal-nextjs", 9301, "redeploy", "v0.2.0", "dev", 2, [job("dev", "in_progress", null, 0)], "in_progress", null),
    pipeRun("14441-portal-nextjs", 9302, "train", "v0.2.0", null, 48,
      [job("dev", "completed", "success", 47), job("qa", "completed", "success", 46), job("prod", "completed", "success", 40)]),
  ]),
];
