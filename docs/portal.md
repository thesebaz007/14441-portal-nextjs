# Engineering portal

Next.js 16 app (App Router, Cache Components, `output: "standalone"`) that reads the organization
through a GitHub App and shows it in one place:

| View | What it shows |
|---|---|
| Overview | Counters, PRs that need attention, recent workflow runs, repositories |
| Teams y miembros | Teams with their members and repos, members with role |
| Pull requests | Every open PR with review state, checks, size and labels |
| Ramas stale | Branches without commits for `STALE_DAYS`, with or without an open PR |
| Wiki | The org wiki repo (`WIKI_REPO`, default `14441-wiki`) with its file tree, Mermaid and table of contents |
| Docs de repos | `README.md` and `docs/**/*.md` of every repo, and whole repos with the `docs` topic |
| Pipelines | Per app: the version each environment has, the latest train and redeploy runs, and a **Desplegar** button per environment |
| Operaciones | IssueOps catalog, request form and request history |
| Estado del portal | Configuration and App permission checks |

```mermaid
flowchart LR
  U[Usuario] -->|"GitHub OAuth o Entra ID (OIDC)"| P[Portal]
  P -->|token de instalación| GH[(GitHub API)]
  GH -->|webhooks| P
  P -->|crea issue| OPS[Repo de operaciones]
  OPS -->|issueops.yml| WF[workflow_dispatch del repo destino]
```

## Security model
- **Who gets in** depends on `AUTH_PROVIDER`:
  - `github` (default): people who sign in with GitHub *and* are members of `GITHUB_ORG`. The user
    token is used once to learn the login and is never stored.
  - `entra`: Microsoft Entra ID, OpenID Connect with authorization code + PKCE, `state` and `nonce`.
    The enterprise app `portal-14441-sso` has *assignment required*, so Entra only issues a code to the
    users assigned to it. The portal verifies the `id_token` (tenant JWKS, issuer, audience, expiry,
    `tid`, `nonce`) and keeps only the name and username. GitHub OAuth is closed in this mode.
- **Session:** a signed cookie (HS256, 8 h,
  `HttpOnly`, `SameSite=Lax`, `Secure` over https).
- **What it reads:** only with the App's installation token, created on the server and never sent to
  the browser. Every view checks the session again on the server (`requireUser`), not only `proxy.ts`.
- **Markdown** is sanitized (scripts, event handlers and `javascript:` links are removed); repo images
  go through `/api/docs/raw`, which serves images only and sandboxes SVGs.
- **IssueOps** requests are validated twice, in the portal and in the workflow, against the same
  catalog. On a public repo only the portal's bot or org members can open a valid request, and only
  members of the operation's `approvers` team can `/approve` or `/reject`.
- Security headers: `X-Frame-Options: DENY`, `nosniff`, HSTS, strict referrer, no camera/mic/geo.

## GitHub App permissions
| Scope | Permission | Used for |
|---|---|---|
| Organization › Members | Read | Teams, members, sign-in membership check, approver check |
| Repository › Metadata | Read | Required by GitHub |
| Repository › Contents | Read | Branches, Markdown, IssueOps catalog |
| Repository › Pull requests | Read | Open PRs |
| Repository › Issues | Read and write | IssueOps requests, labels and comments |
| Repository › Actions | Read and write | Workflow runs, `workflow_dispatch` |

Anything else (Administration, Workflows, Secrets) is not needed and should stay off.
Webhook events, once there is a public URL: `pull_request`, `pull_request_review`, `check_suite`,
`push`, `create`, `delete`, `repository`, `member`, `membership`, `organization`, `team`, `issues`,
`issue_comment`, `workflow_run`.

## Settings (App Service)
All read at runtime, so one build serves every environment.

| Setting | Example | Secret |
|---|---|---|
| `GITHUB_ORG` | `thesebaz007` | |
| `GITHUB_APP_ID` | `6033017` | |
| `GITHUB_APP_CLIENT_ID` | `Iv23lifp6IJHymizhQFy` | |
| `GITHUB_APP_PRIVATE_KEY` | PEM | Key Vault |
| `GITHUB_APP_CLIENT_SECRET` | | Key Vault |
| `SESSION_SECRET` | 48+ random chars, one per environment | Key Vault |
| `GITHUB_WEBHOOK_SECRET` | optional | Key Vault |
| `PORTAL_URL` | `https://app-14441-portal-dev.azurewebsites.net` | |
| `APP_ENVIRONMENT` | `dev` / `qa` / `prod` | |
| `OPS_REPO` | `14441-portal-nextjs` | |
| `WIKI_REPO` | `14441-wiki` | |
| `DOCS_TOPIC` | `docs` | |
| `STALE_DAYS` | `30` | |
| `PORTAL_TIMEZONE` | `America/Bogota` | |
| `AUTH_PROVIDER` | `github` or `entra` | |
| `ENTRA_TENANT_ID` | tenant of the app registration | |
| `ENTRA_CLIENT_ID` | client id of `portal-14441-sso` | |
| `ENTRA_CLIENT_SECRET` | | Key Vault (`portal-entra-client-secret`) |

`GITHUB_APP_INSTALLATION_ID` is optional (found from the org). The version comes from `version.json`
written by CI. Never set `PORTAL_DEMO` or `PORTAL_DEV_LOGIN` in an environment: demo is refused when
an App is configured and the dev login only works under `next dev`.

Each environment needs its callback in the App: `<PORTAL_URL>/api/auth/callback`
(GitHub Apps accept several callback URLs). With `AUTH_PROVIDER=entra` the redirect URI
`<PORTAL_URL>/api/auth/entra/callback` must be registered in `portal-14441-sso`; to let someone in,
assign them to the enterprise app (Entra ID › Enterprise applications › portal-14441-sso › Users and groups). The webhook goes to `<PORTAL_URL>/api/webhooks/github`.
Without webhooks the views refresh on their own every 30 to 60 seconds.

## IssueOps
1. A member picks an operation in **Operaciones**, fills the form and submits.
2. The portal creates an issue in `OPS_REPO` with the request in a ```` ```json issueops ```` block.
3. [`issueops.yml`](../.github/workflows/issueops.yml) validates it against
   [`catalog.yml`](../.github/issueops/catalog.yml). If the environment needs approval it labels the
   issue `issueops:pending` and waits for `/approve` or `/reject` from the `approvers` team.
4. It dispatches the target workflow with the form values as inputs, comments the link and closes
   the issue.

To add an operation, add an entry to `catalog.yml` (by PR) and a `workflow_dispatch` workflow in the
target repo with one input per field. The portal marks an operation as unavailable until that
workflow exists. `smoke-test` works out of the box (it calls `/api/health` of an environment).

An operation can target several repos: `repos: [...]` instead of `repo`, plus a field of type `repo`.
The requester picks the repo there; the portal and the workflow check it against `repos` and do not
send that field to the target workflow.

### Desplegar versión and Pipelines

`deploy-version` runs `deploy-version.yml` in the app picked (API, front or portal). That workflow
calls the template `deploy-release.yml`: it takes the package attached to the Release `vX.Y.Z`
(by the `assets` job of the train) and runs the same `deploy.yml` as the train. Nothing is rebuilt.
qa and prod need `/approve`, and prod also waits for its Environment approval.

**Pipelines** lists the apps of that operation. For each environment it shows the last version
deployed successfully, taken from the `<env> / deploy` jobs of the latest `deployment.yml` and
`deploy-version.yml` runs, and a deploy still running or waiting for approval. **Desplegar** opens
the form with the app and environment filled in (`/ops/new/deploy-version?app=...&environment=...`).
It only needs Actions read, which the App already has.

Repo configuration the workflow needs:

| Kind | Name | Value |
|---|---|---|
| Variable | `ISSUEOPS_APP_CLIENT_ID` | the App's Client ID |
| Secret | `ISSUEOPS_APP_PRIVATE_KEY` | the App's private key |
| Variable (optional) | `ISSUEOPS_APP_SLUG` | `14441-nextjs-app` |

And a team `platform-approvers` with the people who approve (or change `approvers` in the catalog).

## Local
```bash
cd src
cp .env.example .env.local
# Option A: PORTAL_DEMO=1 for sample data.
# Option B: real data. Set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_FILE (path to the .pem, outside
#           any repo) and PORTAL_DEV_LOGIN=<your login> to skip OAuth while developing.
# Real sign-in locally: GITHUB_APP_CLIENT_SECRET_FILE (file with only the secret, outside any repo),
#           an empty PORTAL_DEV_LOGIN, and http://localhost:3000/api/auth/callback in the App's
#           Callback URLs.
npm ci && npm run dev
```
`npm test` covers Markdown sanitizing and link rewriting, sessions, IssueOps validation and target repos,
and the version per environment of Pipelines.
