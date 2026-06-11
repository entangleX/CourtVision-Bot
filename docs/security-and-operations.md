# Security and Operations

## Secret Storage

Local secrets are stored only in ignored files:

- `.env`
- `secrets/`

These paths are ignored by both git and Docker build context. Do not paste secrets into tracked docs or source files.

## Rotation Needed

Rotate these after setup/testing because they were shared during chat-based setup:

- Microsoft Bot client secret
- Atlassian API token
- GitHub personal access token
- Teams webhook shared secret

## Current Hosting

The bot runs on Azure Container Apps:

```text
https://courtvision-update-bot.happyocean-1f2aa800.eastus.azurecontainerapps.io
```

Azure Bot messaging endpoint:

```text
https://courtvision-update-bot.happyocean-1f2aa800.eastus.azurecontainerapps.io/api/messages
```

Webhook endpoints:

```text
https://courtvision-update-bot.happyocean-1f2aa800.eastus.azurecontainerapps.io/webhooks/github
https://courtvision-update-bot.happyocean-1f2aa800.eastus.azurecontainerapps.io/webhooks/jira
```

## Team Access

Team members should use their `@CourtVision508.onmicrosoft.com` accounts. They have existing trial Microsoft 365 Business Premium seats assigned and are members of the CourtVision Team.
