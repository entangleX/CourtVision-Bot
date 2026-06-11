# Azure Deployment

This deploys the Teams bot to Azure App Service so team members can use it without your laptop or a temporary tunnel.

## Target Architecture

- Runtime: Azure App Service for Linux, Node 20
- Bot registration: existing Azure Bot resource
- Teams app: one uploaded app package with the stable Azure URL

## One-Time Requirements

Install Azure CLI:

```bash
brew install azure-cli
az login
```

Use the same Azure tenant/subscription where the Azure Bot was created.

## Deploy

From this project:

```bash
cd "/Users/osho/Desktop/Teams Bot"
set -a
source .env
set +a
APP_NAME=courtvision-update-bot ./scripts/deploy-azure-app-service.sh
```

If Linux App Service quota is blocked, deploy to Windows App Service instead:

```bash
APP_NAME=courtvision-update-bot-rohit AZURE_OS=windows ./scripts/deploy-azure-app-service.sh
```

If the app name is taken, use a globally unique name:

```bash
APP_NAME=courtvision-update-bot-rohit ./scripts/deploy-azure-app-service.sh
```

The script prints the stable endpoint:

```text
https://APP_NAME.azurewebsites.net/api/messages
```

## Update Azure Bot

In Azure Portal -> Azure Bot -> Configuration, set Messaging endpoint to:

```text
https://APP_NAME.azurewebsites.net/api/messages
```

Save the setting.

## Rebuild Teams Package

Update `.env`:

```text
PUBLIC_BASE_URL=https://APP_NAME.azurewebsites.net
```

Then run:

```bash
npm run manifest
zip -j -o manifest/courtvision-update-bot.zip manifest/appPackage/manifest.json manifest/appPackage/color.png manifest/appPackage/outline.png
```

Upload the new zip to Teams.

## Make It Available To Members

For a small team:

1. Upload the app zip to the `CourtVision` team/channel once.
2. Add the bot to the `General` channel or group chat.
3. Everyone in that team can use it from Teams. They do not install anything locally.

For org-wide availability:

1. Ask a Teams admin to upload the zip in Teams Admin Center -> Teams apps -> Manage apps.
2. Mark it allowed/published for your users.
3. Optionally pin it with an app setup policy.

## Security Cleanup

Rotate the Microsoft client secret and Atlassian API token after testing because they were pasted into chat during setup.
