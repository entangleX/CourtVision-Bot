const { ActivityHandler } = require("botbuilder");
const {
  getProjectStatus,
  getJiraSummary,
  getDeploymentChecklist,
  getManifestChecklist,
} = require("./project-data");
const { getGitHubSummary } = require("./github");
const {
  executeJiraWritePlan,
  handleJiraCommand,
  getLiveBlockers,
  getMyTickets,
  planJiraWriteCommand,
} = require("./jira");
const {
  listSubscriptions,
  subscribeConversation,
  unsubscribeConversation,
} = require("./notifications");

const pendingPlansByConversation = new Map();

class ProjectUpdateBot extends ActivityHandler {
  constructor() {
    super();

    this.onMessage(async (context, next) => {
      const text = (context.activity.text || "").replace(/<at>.*?<\/at>/g, "").trim();
      const response = await routeCommand(text, context);
      await context.sendActivity(response);
      await next();
    });

    this.onMembersAdded(async (context, next) => {
      const membersAdded = context.activity.membersAdded || [];
      for (const member of membersAdded) {
        if (member.id !== context.activity.recipient.id) {
          await context.sendActivity(helpMessage());
        }
      }
      await next();
    });
  }
}

async function routeCommand(text, context) {
  const normalized = text.toLowerCase();
  const conversationId = context.activity.conversation?.id || "default";

  if (!normalized || normalized === "help") {
    return helpMessage();
  }

  if (normalized === "subscribe") {
    const subscription = subscribeConversation(context);
    return [
      "**Subscribed**",
      "",
      `This ${subscription.name} will receive GitHub and Jira webhook updates.`,
      "",
      "Configure GitHub/Jira webhooks to point at this bot's Azure webhook URLs.",
    ].join("\n");
  }

  if (normalized === "unsubscribe") {
    const removed = unsubscribeConversation(context);
    return removed ? "Unsubscribed this conversation from webhook updates." : "This conversation was not subscribed.";
  }

  if (normalized === "subscriptions") {
    const items = listSubscriptions();
    if (!items.length) {
      return "No conversations are subscribed in this running bot instance. Send `subscribe` here to enable webhook updates.";
    }
    return ["**Subscribed conversations**", "", ...items.map((item) => `- ${item.name} (${item.subscribedAt})`)].join("\n");
  }

  if (normalized === "cancel") {
    pendingPlansByConversation.delete(conversationId);
    return "Cancelled the pending Jira action.";
  }

  if (normalized === "confirm") {
    const pendingPlans = pendingPlansByConversation.get(conversationId);
    if (!pendingPlans?.length) {
      return "There is no pending Jira action to confirm.";
    }

    pendingPlansByConversation.delete(conversationId);
    const results = [];
    for (const plan of pendingPlans) {
      results.push(await executeJiraWritePlan(plan));
    }

    return ["**Jira actions completed**", "", ...results.map((result) => `- ${result}`)].join("\n");
  }

  const writePlans = [];
  for (const line of text.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
    const plan = await planJiraWriteCommand(line);
    if (plan) {
      writePlans.push(plan);
    }
  }

  if (writePlans.length) {
    pendingPlansByConversation.set(conversationId, writePlans);
    return [
      "**Confirm Jira actions**",
      "",
      ...writePlans.map(formatPlan),
      "",
      "Reply `confirm` to execute, or `cancel` to discard.",
    ].join("\n");
  }

  if (["status", "project", "update"].includes(normalized)) {
    return getProjectStatus();
  }

  if (normalized.startsWith("jira")) {
    try {
      return await handleJiraCommand(text);
    } catch (error) {
      console.error("[jira]", error);
      return [
        "**Jira error**",
        "",
        error.message,
        "",
        "Falling back to the local bridge snapshot:",
        "",
        getJiraSummary(),
      ].join("\n");
    }
  }

  if (normalized.includes("blocker")) {
    try {
      return await getLiveBlockers();
    } catch (error) {
      console.error("[jira blockers]", error);
      return `**Jira blockers error**\n\n${error.message}`;
    }
  }

  if (normalized === "my tickets" || normalized === "mine") {
    try {
      return await getMyTickets();
    } catch (error) {
      console.error("[jira my tickets]", error);
      return `**My tickets error**\n\n${error.message}`;
    }
  }

  if (normalized.startsWith("github") || normalized === "prs" || normalized === "pull requests") {
    return getGitHubSummary();
  }

  if (normalized === "deploy" || normalized === "gcp" || normalized === "cloud run") {
    return getDeploymentChecklist();
  }

  if (normalized === "manifest" || normalized === "teams app") {
    return getManifestChecklist();
  }

  return [
    `I do not know the command "${text}" yet.`,
    "",
    helpMessage(),
  ].join("\n");
}

function helpMessage() {
  return [
    "Hi, I am your project update bot. Try one of these commands:",
    "",
    "- `status` - project milestone summary",
    "- `jira` - current Jira sprint snapshot from the bridge file",
    "- `jira CV26-3` - live Jira ticket detail when credentials are configured",
    "- `blockers` - active blockers",
    "- `my tickets` - live Jira tickets assigned to the API user",
    "- `comment CV26-9 Finished draft` - prepare a Jira comment",
    "- `start CV26-18` - prepare an In Progress transition",
    "- `block CV26-14 Waiting for data` - prepare a blocker update",
    "- `github` - recent PRs/issues when `GITHUB_TOKEN` is configured",
    "- `subscribe` - send GitHub/Jira webhook updates to this chat/channel",
    "- `unsubscribe` - stop webhook updates here",
    "- `deploy` - Azure deployment checklist",
    "- `manifest` - Teams app package checklist",
  ].join("\n");
}

function formatPlan(plan) {
  if (plan.comment) {
    return `- ${plan.label}: "${plan.comment}"`;
  }
  return `- ${plan.label}`;
}

module.exports = { ProjectUpdateBot };
