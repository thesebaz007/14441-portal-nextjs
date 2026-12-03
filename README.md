# 14441-portal-nextjs

Engineering portal of the `thesebaz007` org. It shows teams, members, open PRs, stale branches,
the wiki ([`14441-wiki`](https://github.com/thesebaz007/14441-wiki)), Markdown docs from every repo and
IssueOps requests. Everything is read live through the GitHub App `14441-nextjs-app`.

It consumes the DevSecOps standard ([`thesebaz007/14441-devsecops-templates`](https://github.com/thesebaz007/14441-devsecops-templates)).
Setup, settings, security model and the IssueOps flow are in [docs/portal.md](docs/portal.md).

## Release
1. `git switch -c release/vX.Y.Z main` and push.
2. Open a PR to `main`. The train `ci → dev → qa → prod` runs, and prod waits for approval in its Environment.
3. When `deploy / prod / deploy` is green, merge with a merge commit. `vX.Y.Z` is tagged on `main`.

Build once, promote: the same package runs in every environment. Settings are App Service settings
read at runtime. `version.json` (written by CI) is served at `/api/version`.

## Local
```bash
cd src && cp .env.example .env.local   # fill it in, or PORTAL_DEMO=1 for sample data
npm ci && npm run dev                  # http://localhost:3000, /status shows what is missing
npm test && npm run build
```

`.env.local`, the App's private key and its client secret never go to git.
