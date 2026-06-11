const fs = require("fs");
const path = require("path");

const projectName = process.env.PROJECT_NAME || "CourtVision AI";
const jiraSiteUrl = process.env.JIRA_SITE_URL || "https://rohit6053patel.atlassian.net";
const jiraProjectKey = process.env.JIRA_PROJECT_KEY || "CV26";
const jiraBoardId = process.env.JIRA_BOARD_ID || "3";

function getProjectStatus() {
  return [
    `**${projectName} status**`,
    "",
    "- Mission: Wimbledon 2026 predictive analytics and explainable AI.",
    "- Main priority: Phase 1 submission due 28 June 2026, 11:59 PM IST.",
    `- Jira: ${jiraSiteUrl}/jira/software/c/projects/${jiraProjectKey}/boards/${jiraBoardId}`,
    "- Source of truth: Jira for work status, GitHub for code, Confluence/docs for decisions.",
    "",
    "Use `jira`, `blockers`, or `github` for more detail.",
  ].join("\n");
}

function getJiraSummary() {
  const inflow = readOptionalProjectFile("jira/inflow.md");

  if (!inflow) {
    return [
      "**Jira summary**",
      "",
      "I cannot find `jira/inflow.md` from this bot runtime yet.",
      "",
      "For live Jira status, either mount/copy the repo files into the container or connect a Jira API integration later.",
      `Board: ${jiraSiteUrl}/jira/software/c/projects/${jiraProjectKey}/boards/${jiraBoardId}`,
    ].join("\n");
  }

  const sprint = firstMatch(inflow, /## Sprint 1[\s\S]*?(?=\n### |\n## |$)/)
    || firstMatch(inflow, /## Current Sprint[\s\S]*?(?=\n## |$)/)
    || "No sprint section found.";
  const tickets = firstMatch(inflow, /### Active Sprint Ticket List[\s\S]*?(?=\n### |\n## |$)/)
    || firstMatch(inflow, /## Ticket Snapshot[\s\S]*?(?=\n## |$)/)
    || "No ticket snapshot found.";

  return trimForTeams([
    "**Jira summary**",
    "",
    sprint.trim(),
    "",
    tickets.trim(),
  ].join("\n"));
}

function getBlockers() {
  const inflow = readOptionalProjectFile("jira/inflow.md");

  if (!inflow) {
    return [
      "**Blockers**",
      "",
      "No local Jira bridge file was found. Run the Jira bridge sync or connect Jira API credentials.",
    ].join("\n");
  }

  const blockers = firstMatch(inflow, /### Blockers[\s\S]*?(?=\n### |\n## |$)/)
    || firstMatch(inflow, /## Blockers[\s\S]*?(?=\n## |$)/)
    || "No blocker section found.";

  return trimForTeams(["**Blockers**", "", blockers.trim()].join("\n"));
}

function getDeploymentChecklist() {
  const azureUrl = process.env.PUBLIC_BASE_URL || "https://courtvision-update-bot.happyocean-1f2aa800.eastus.azurecontainerapps.io";

  return [
    "**Azure deployment checklist**",
    "",
    `- Hosting: Azure Container Apps`,
    `- App URL: ${azureUrl}`,
    `- Azure Bot messaging endpoint: ${azureUrl}/api/messages`,
    `- GitHub webhook endpoint: ${azureUrl}/webhooks/github`,
    `- Jira webhook endpoint: ${azureUrl}/webhooks/jira`,
    "",
    "Send `subscribe` in a Teams chat/channel to receive webhook updates there.",
  ].join("\n");
}

function getManifestChecklist() {
  return [
    "**Teams app manifest checklist**",
    "",
    "The app is published in Teams Admin Center as `CourtVision AI`.",
    "",
    "- Current hosting: Azure Container Apps",
    "- Team members should sign in with their CourtVision tenant accounts.",
    "- In Teams, use Apps -> Built for your org -> CourtVision AI, or use the pinned app if admin pinning is enabled.",
  ].join("\n");
}

function readOptionalProjectFile(relativePath) {
  const candidates = [
    path.resolve(process.cwd(), relativePath),
    path.resolve(process.cwd(), "..", "Wimbledon_Hackathon_EXL26", relativePath),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate, "utf8");
    }
  }

  return "";
}

function firstMatch(text, pattern) {
  const match = text.match(pattern);
  return match ? match[0] : "";
}

function trimForTeams(text, maxLength = 3500) {
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 80).trim()}\n\n...truncated. Ask for a narrower command next.`;
}

module.exports = {
  getProjectStatus,
  getJiraSummary,
  getBlockers,
  getDeploymentChecklist,
  getManifestChecklist,
};
