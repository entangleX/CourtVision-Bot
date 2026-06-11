# Teams Project Update Bot

Microsoft Teams bot for project updates from Jira bridge files, GitHub, and deployment checklists.

The first version is intentionally small and free-tier friendly:

- Runs locally with Node.js.
- Deploys to Google Cloud Run.
- Connects to Teams through a free Azure Bot resource.
- Reads Jira state from `jira/inflow.md` when it is available.
- Summarizes GitHub PRs/issues when `GITHUB_TOKEN` is configured.

## Commands

```text
help
status
jira
jira CV26-3
blockers
my tickets
github
deploy
manifest
```

## Local Setup

```bash
npm install
cp .env.example .env
npm start
```

The bot listens on:

```text
http://localhost:8080/api/messages
```

For Teams local testing, use Microsoft 365 Agents Toolkit or another secure tunnel, then point the Azure Bot messaging endpoint at:

```text
https://YOUR-TUNNEL-URL/api/messages
```

## Cloud Run

```bash
gcloud run deploy teams-project-update-bot --source . --region us-central1 --allow-unauthenticated
```

Set these Cloud Run environment variables:

```text
MicrosoftAppType=MultiTenant
MicrosoftAppId=...
MicrosoftAppPassword=...
MicrosoftAppTenantId=...
PROJECT_NAME=CourtVision AI
JIRA_SITE_URL=https://rohit6053patel.atlassian.net
JIRA_PROJECT_KEY=CV26
JIRA_BOARD_ID=3
GITHUB_REPO=entangleX/CourtVision
ATLASSIAN_EMAIL=...
ATLASSIAN_API_TOKEN=...
GITHUB_TOKEN=...
```

Create an Atlassian API token at:

```text
https://id.atlassian.com/manage-profile/security/api-tokens
```

Then set your Azure Bot messaging endpoint to:

```text
https://YOUR-CLOUD-RUN-URL/api/messages
```

## Teams App Package

After filling `.env`, generate the manifest package files:

```bash
npm run manifest
```

Zip these generated files:

```text
manifest/appPackage/manifest.json
manifest/appPackage/color.png
manifest/appPackage/outline.png
```

Upload that zip in Teams through Apps -> Manage your apps -> Upload a custom app.

## Azure Deployment

For proper always-on team access, deploy to Azure App Service:

```bash
set -a
source .env
set +a
APP_NAME=courtvision-update-bot ./scripts/deploy-azure-app-service.sh
```

Full steps are in `docs/azure-deploy.md`.
