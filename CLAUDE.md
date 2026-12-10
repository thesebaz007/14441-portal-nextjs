# 14441-portal-nextjs

Portal de ingeniería de la org `thesebaz007` (Next.js 16, App Router, Cache Components, standalone).
Lee la org con la GitHub App `14441-nextjs-app` y lanza operaciones IssueOps.
Guía completa: `docs/portal.md`. Contexto general del proyecto: `../CLAUDE.md` y `../_portal/HANDOFF.md`.

## Reglas
- Nunca van a git, logs ni chat: el `.pem` de la App, `client-secret.txt` (los dos en `../`) ni ningún `.env.local`.
- Nada de push a `main`. Se trabaja en ramas y PR. Los releases van por `release/vX.Y.Z → main` con el tren
  `ci → dev → qa → prod`, merge commit y la rama al día. El check requerido es `deploy / prod / deploy`.
- Workflows: actions fijadas por SHA, `permissions: {}` arriba, nunca `secrets: inherit`, `actionlint` antes de push.
- No cambiar `devsecops/` (GitVersion y vars-files) ni `deployment.yml` sin preguntarle a sebastian.

## Estructura
- `src/app/(portal)/`: páginas (overview, teams, pulls, branches, wiki, docs, pipelines, ops, status). `src/app/api/`: auth, webhooks, health, version, docs/raw.
- `src/lib/config.ts`: settings en runtime. `src/lib/github/queries.ts`: lecturas cacheadas (`"use cache"` + `cacheTag`).
- `src/lib/markdown.ts`: pipeline de Markdown (sanitize, Mermaid, alerts, links). `src/lib/issueops.ts` y `src/lib/pipelines.ts`: reglas puras.
- `.github/issueops/`: catálogo y script de IssueOps. `.github/workflows/`: `deployment.yml` (tren), `deploy-version.yml` (re-despliegue), `issueops.yml`, `ops-smoke-test.yml`.
- Pruebas: `cd src && npm test` (node --test). Antes de commit: `npx tsc --noEmit`, `npx eslint .`, `npm test`.

## Correr en local
```powershell
cd src
npm ci
npm run dev   # http://localhost:3000
```
`.env.local` se puede copiar de `../_portal/src/.env.local` (trae la ruta al .pem y `PORTAL_DEV_LOGIN=sebaz07`).
Cambia `OPS_REPO=14441-portal-nextjs`. Si Turbopack falla con `0xc0000142`, reinicia `next dev` o usa `npx next dev --webpack`.

## Pendientes, en orden
1. **Crear el repo** (si todavía no existe):
   `gh repo create thesebaz007/14441-portal-nextjs --public --source . --remote origin --push`
   y después proteger `main` igual que en los demás consumidores: PR obligatorio, check `deploy / prod / deploy`,
   rama al día, solo merge commit. Environments `dev`, `qa`, `prod` (prod con revisor).
2. **Primer release:** `git switch -c release/v0.1.0`, push y PR a `main`. Hoy `deployment.yml` corre con `dry-run: true`.
3. **IssueOps** en este repo: variable `ISSUEOPS_APP_CLIENT_ID=Iv23lifp6IJHymizhQFy` y secret
   `ISSUEOPS_APP_PRIVATE_KEY` desde el .pem sin imprimirlo (`gh secret set ISSUEOPS_APP_PRIVATE_KEY < ../14441-nextjs-app.*.pem`).
   Crear el team `platform-approvers`. Pedir OK al usuario antes.
4. **Azure:** el portal usa sus propios App Services `app-14441-portal-{dev,qa,prod}` (vars-files). Hay que agregarlos
   en `../14441-infra-azure` (Terraform), con sus settings y los secretos en Key Vault, y la callback
   `https://app-14441-portal-{env}.azurewebsites.net/api/auth/callback` en la App. Luego quitar `dry-run`.
5. **Wiki:** crear `thesebaz007/14441-wiki` desde `../14441-wiki` (ver su README o `../CLAUDE.md`).
6. Login real: client secret en `../client-secret.txt` y callback `http://localhost:3000/api/auth/callback`.
