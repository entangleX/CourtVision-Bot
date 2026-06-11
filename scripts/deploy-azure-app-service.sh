#!/usr/bin/env bash
set -euo pipefail

APP_NAME="${APP_NAME:-courtvision-update-bot}"
RESOURCE_GROUP="${RESOURCE_GROUP:-rg-courtvision-teams-bot}"
LOCATION="${LOCATION:-eastus}"
PLAN_NAME="${PLAN_NAME:-asp-courtvision-teams-bot}"
SKU="${SKU:-F1}"
ZIP_PATH="${ZIP_PATH:-deploy/teams-bot.zip}"
AZURE_OS="${AZURE_OS:-linux}"

required_env() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    echo "Missing required environment variable: $name" >&2
    exit 1
  fi
}

required_env "MicrosoftAppType"
required_env "MicrosoftAppId"
required_env "MicrosoftAppPassword"
required_env "MicrosoftAppTenantId"
required_env "JIRA_SITE_URL"
required_env "JIRA_PROJECT_KEY"
required_env "ATLASSIAN_EMAIL"
required_env "ATLASSIAN_API_TOKEN"

PUBLIC_BASE_URL="https://${APP_NAME}.azurewebsites.net"

mkdir -p deploy
rm -f "$ZIP_PATH"

zip -r "$ZIP_PATH" \
  package.json \
  package-lock.json \
  web.config \
  src \
  -x "node_modules/*" ".env" ".npm-cache/*"

az group create \
  --name "$RESOURCE_GROUP" \
  --location "$LOCATION"

if [[ "$AZURE_OS" == "windows" ]]; then
  az appservice plan create \
    --name "$PLAN_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --sku "$SKU"

  az webapp create \
    --name "$APP_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --plan "$PLAN_NAME" \
    --runtime "NODE:20LTS"
else
  az appservice plan create \
    --name "$PLAN_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --sku "$SKU" \
    --is-linux

  az webapp create \
    --name "$APP_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --plan "$PLAN_NAME" \
    --runtime "NODE:20-lts"
fi

az webapp config appsettings set \
  --name "$APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --settings \
    SCM_DO_BUILD_DURING_DEPLOYMENT=true \
    PORT=8080 \
    PUBLIC_BASE_URL="$PUBLIC_BASE_URL" \
    PROJECT_NAME="${PROJECT_NAME:-CourtVision AI}" \
    MicrosoftAppType="$MicrosoftAppType" \
    MicrosoftAppId="$MicrosoftAppId" \
    MicrosoftAppPassword="$MicrosoftAppPassword" \
    MicrosoftAppTenantId="$MicrosoftAppTenantId" \
    JIRA_SITE_URL="$JIRA_SITE_URL" \
    JIRA_PROJECT_KEY="$JIRA_PROJECT_KEY" \
    JIRA_BOARD_ID="${JIRA_BOARD_ID:-3}" \
    ATLASSIAN_EMAIL="$ATLASSIAN_EMAIL" \
    ATLASSIAN_API_TOKEN="$ATLASSIAN_API_TOKEN" \
    GITHUB_REPO="${GITHUB_REPO:-entangleX/CourtVision}" \
    GITHUB_TOKEN="${GITHUB_TOKEN:-}"

az webapp deploy \
  --name "$APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --src-path "$ZIP_PATH" \
  --type zip

echo
echo "Azure App Service URL:"
echo "$PUBLIC_BASE_URL"
echo
echo "Set Azure Bot messaging endpoint to:"
echo "${PUBLIC_BASE_URL}/api/messages"
echo
echo "Then set PUBLIC_BASE_URL=${PUBLIC_BASE_URL} locally and run:"
echo "npm run manifest"
