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
  const user = payload.user?.displayName || payload.user?.name || "unknown";
  const event = payload.webhookEvent || payload.issue_event_type_name || "jira:event";
  const baseUrl = (process.env.JIRA_SITE_URL || "").replace(/\/$/, "");
  const issueUrl = issue.key && baseUrl ? `${baseUrl}/browse/${issue.key}` : "";

  return [
    `**Jira update: ${issue.key || "unknown issue"}**`,
    "",
    `Event: ${event}`,
    `Summary: ${fields.summary || "Unknown"}`,
    `Status: ${fields.status?.name || "Unknown"}`,
    `Updated by: ${user}`,
    issueUrl,
  ].filter(Boolean).join("\n");
}

module.exports = {
  formatGitHubWebhook,
  formatJiraWebhook,
};
