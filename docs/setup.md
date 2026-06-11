# Build and Connect the Teams Bot

## 1. Create Microsoft Bot Credentials

1. In Azure Portal, create an Azure Bot resource.
2. Choose the free F0 tier.
3. Copy the Microsoft App ID.
4. Create a client secret and copy the value.
5. Enable the Microsoft Teams channel.

## 2. Configure This App

Copy the example environment file:

```bash
cp .env.example .env
```

Fill:

```text
MicrosoftAppId=
MicrosoftAppPassword=
MicrosoftAppType=MultiTenant
PUBLIC_BASE_URL=
```

Use `GITHUB_TOKEN` only if you want live GitHub PR and issue summaries.

## 3. Run Locally

```bash
npm install
npm start
```

Expose local port `8080` with Microsoft 365 Agents Toolkit dev tunnel, ngrok, or another HTTPS tunnel.

Set the Azure Bot messaging endpoint to:

```text
https://YOUR-TUNNEL-URL/api/messages
```

## 4. Deploy to Google Cloud Run

```bash
gcloud config set project agi-lab-499017
gcloud run deploy teams-project-update-bot --source . --region us-central1 --allow-unauthenticated
```

After deployment, update Azure Bot:

```text
https://YOUR-CLOUD-RUN-URL/api/messages
```

Also update Cloud Run env vars with the Microsoft credentials.

## 5. Package for Teams

```bash
npm run manifest
```

Create a zip containing only:

```text
manifest.json
color.png
outline.png
```

Upload the zip in Microsoft Teams.

## Next Integrations

- Add Jira REST API support when Atlassian API tokens are ready.
- Add Confluence summary commands for decision logs and meeting notes.
- Add proactive scheduled messages using Cloud Scheduler.
