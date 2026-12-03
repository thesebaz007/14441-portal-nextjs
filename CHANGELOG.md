# Changelog

All notable changes to this project are documented here. Versions follow SemVer and are tagged on `main`
after each `release/vX.Y.Z` PR is merged.

## [0.2.0] - 2026-12-03

### Added
- Sign-in with Microsoft Entra ID (`AUTH_PROVIDER=entra`): OpenID Connect with authorization code + PKCE,
  `state` and `nonce`; the `id_token` is verified against the tenant JWKS (issuer, audience, expiry,
  `tid`, `nonce`). Only users assigned to the enterprise app `portal-14441-sso` get in. GitHub OAuth is
  closed while Entra is active. `/status` shows the Entra settings.

### Changed
- Real deploy to Azure App Service (`dry-run: false`) on `app-14441-portal-{dev,qa,prod}`, with Azure login
  through OIDC (`gh-14441-deployer`) and the `AZURE_*` Environment variables.

## [0.1.0] - 2026-12-03

### Added
- Engineering portal (Next.js 16, App Router, Cache Components, standalone output) that reads the
  `thesebaz007` org live through the GitHub App `14441-nextjs-app`.
- Pages: overview, teams and members, open pull requests, stale branches, wiki (`14441-wiki`),
  Markdown docs from every repo, IssueOps requests and `/status`.
- GitHub login restricted to org members, plus `/api/health` and `/api/version`.
- IssueOps catalog and workflow (`issueops.yml`, `ops-smoke-test.yml`).
- `deployment.yml` on the DevSecOps standard: `ci → dev → qa → prod`, build once / promote
  (still `dry-run: true` until the `app-14441-portal-*` App Services and OIDC exist).
