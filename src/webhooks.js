function formatGitHubWebhook(event, payload) {
  const repo = payload.repository?.full_name || process.env.GITHUB_REPO || "GitHub";

  if (event === "push") {
    const branch = (payload.ref || "").replace("refs/heads/", "");
    const commits = payload.commits || [];
    const latest = commits.slice(-3).map((commit) => {
      const message = (commit.message || "").split("\n")[0];
      return `- ${commit.id?.slice(0, 7) || "commit"} ${message} (${commit.author?.name || "unknown"})`;
    }).join("\n") || "- No commits listed.";

    return [
      `**GitHub push: ${repo}**`,
      "",
      `Branch: ${branch || "unknown"}`,
      `Pushed by: ${payload.pusher?.name || "unknown"}`,
      "",
      latest,
      payload.compare ? "" : null,
      payload.compare ? `Compare: ${payload.compare}` : null,
    ].filter(Boolean).join("\n");
  }

  if (event === "pull_request") {
    const pr = payload.pull_request || {};
    return [
      `**GitHub PR ${payload.action || "updated"}: ${repo}**`,
      "",
      `#${pr.number} ${pr.title || "Untitled"}`,
      `Author: ${pr.user?.login || "unknown"}`,
      `State: ${pr.state || "unknown"}`,
      pr.html_url || "",
    ].filter(Boolean).join("\n");
  }

  if (event === "issues") {
    const issue = payload.issue || {};
    return [
      `**GitHub issue ${payload.action || "updated"}: ${repo}**`,
      "",
      `#${issue.number} ${issue.title || "Untitled"}`,
      `Author: ${issue.user?.login || "unknown"}`,
      `State: ${issue.state || "unknown"}`,
      issue.html_url || "",
    ].filter(Boolean).join("\n");
  }

  return [
    `**GitHub ${event || "event"}: ${repo}**`,
    "",
    "A GitHub webhook event was received.",
  ].join("\n");
}

function formatJiraWebhook(payload) {
  const issue = payload.issue || {};
  const fields = issue.fields || {};
  const user = getJiraActor(payload);
  const event = payload.webhookEvent || payload.issue_event_type_name || "jira:event";
  const baseUrl = (process.env.JIRA_SITE_URL || "").replace(/\/$/, "");
  const issueUrl = issue.key && baseUrl ? `${baseUrl}/browse/${issue.key}` : "";
  const comment = formatJiraComment(payload.comment);

  return [
    `**Jira update: ${issue.key || "unknown issue"}**`,
    "",
    `Event: ${event}`,
    `Summary: ${fields.summary || "Unknown"}`,
    `Status: ${fields.status?.name || "Unknown"}`,
    `Updated by: ${user}`,
    comment ? `Comment: ${comment}` : null,
    issueUrl,
  ].filter(Boolean).join("\n");
}

function getJiraActor(payload) {
  const candidates = [
    payload.user,
    payload.actor,
    payload.comment?.author,
    payload.comment?.updateAuthor,
    payload.changelog?.author,
    payload.issue?.fields?.creator,
    payload.issue?.fields?.reporter,
    payload.issue?.fields?.assignee,
  ];

  for (const candidate of candidates) {
    const name = formatJiraUser(candidate);
    if (name) {
      return name;
    }
  }

  return "unknown";
}

function formatJiraUser(user) {
  if (!user) {
    return "";
  }

  if (typeof user === "string") {
    return user;
  }

  return user.displayName
    || user.publicName
    || user.name
    || user.emailAddress
    || user.accountId
    || "";
}

function formatJiraComment(comment) {
  if (!comment?.body) {
    return "";
  }

  const body = typeof comment.body === "string"
    ? comment.body
    : extractTextFromAtlassianDoc(comment.body);
  const singleLine = body.replace(/\s+/g, " ").trim();

  if (!singleLine) {
    return "";
  }

  return singleLine.length > 140 ? `${singleLine.slice(0, 137)}...` : singleLine;
}

function extractTextFromAtlassianDoc(node) {
  if (!node) {
    return "";
  }

  if (typeof node === "string") {
    return node;
  }

  if (Array.isArray(node)) {
    return node.map(extractTextFromAtlassianDoc).filter(Boolean).join(" ");
  }

  if (node.text) {
    return node.text;
  }

  return extractTextFromAtlassianDoc(node.content);
}

module.exports = {
  formatGitHubWebhook,
  formatJiraWebhook,
};
