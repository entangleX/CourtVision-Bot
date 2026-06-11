const https = require("https");

const jiraSiteUrl = (process.env.JIRA_SITE_URL || "https://rohit6053patel.atlassian.net").replace(/\/$/, "");
const jiraProjectKey = process.env.JIRA_PROJECT_KEY || "CV26";
const jiraEmail = process.env.ATLASSIAN_EMAIL;
const jiraToken = process.env.ATLASSIAN_API_TOKEN;

async function handleJiraCommand(text) {
  const normalized = text.trim();
  const issueKey = normalized.match(/\b[A-Z][A-Z0-9]+-\d+\b/i)?.[0]?.toUpperCase();

  if (!hasJiraCredentials()) {
    return missingJiraCredentialsMessage(issueKey);
  }

  if (issueKey) {
    return getIssueSummary(issueKey);
  }

  return getProjectIssuesSummary();
}

async function getLiveBlockers() {
  if (!hasJiraCredentials()) {
    return missingJiraCredentialsMessage();
  }

  const jql = `project = ${jiraProjectKey} AND (statusCategory != Done AND (status = BLOCKED OR text ~ "blocked")) ORDER BY updated DESC`;
  const issues = await searchIssues(jql, 10);

  if (!issues.length) {
    return ["**Live Jira blockers**", "", "No blocked open tickets found."].join("\n");
  }

  return [
    "**Live Jira blockers**",
    "",
    ...issues.map(formatIssueLine),
  ].join("\n");
}

async function getMyTickets() {
  if (!hasJiraCredentials()) {
    return missingJiraCredentialsMessage();
  }

  const jql = `project = ${jiraProjectKey} AND assignee = currentUser() AND statusCategory != Done ORDER BY priority DESC, updated DESC`;
  const issues = await searchIssues(jql, 10);

  if (!issues.length) {
    return ["**My Jira tickets**", "", "No open tickets assigned to the Jira API user."].join("\n");
  }

  return [
    "**My Jira tickets**",
    "",
    ...issues.map(formatIssueLine),
  ].join("\n");
}

async function planJiraWriteCommand(text) {
  const trimmed = text.trim();
  const commentMatch = trimmed.match(/^comment\s+([A-Z][A-Z0-9]+-\d+)\s+([\s\S]+)$/i);
  if (commentMatch) {
    return {
      label: `Add comment to ${commentMatch[1].toUpperCase()}`,
      action: "comment",
      issueKey: commentMatch[1].toUpperCase(),
      comment: commentMatch[2].trim(),
    };
  }

  const startMatch = trimmed.match(/^start\s+([A-Z][A-Z0-9]+-\d+)$/i);
  if (startMatch) {
    return {
      label: `Move ${startMatch[1].toUpperCase()} to In Progress`,
      action: "transition",
      issueKey: startMatch[1].toUpperCase(),
      targetStatus: "In Progress",
    };
  }

  const blockMatch = trimmed.match(/^block\s+([A-Z][A-Z0-9]+-\d+)\s+([\s\S]+)$/i);
  if (blockMatch) {
    return {
      label: `Block ${blockMatch[1].toUpperCase()}`,
      action: "block",
      issueKey: blockMatch[1].toUpperCase(),
      targetStatus: "BLOCKED",
      comment: `Blocked: ${blockMatch[2].trim()}`,
    };
  }

  return null;
}

async function executeJiraWritePlan(plan) {
  if (!hasJiraCredentials()) {
    return missingJiraCredentialsMessage(plan.issueKey);
  }

  if (plan.action === "comment") {
    await addIssueComment(plan.issueKey, plan.comment);
    return `Added comment to ${linkIssue(plan.issueKey)}.`;
  }

  if (plan.action === "transition") {
    const transition = await findTransition(plan.issueKey, plan.targetStatus);
    await transitionIssue(plan.issueKey, transition.id);
    return `Moved ${linkIssue(plan.issueKey)} to ${transition.to?.name || plan.targetStatus}.`;
  }

  if (plan.action === "block") {
    await addIssueComment(plan.issueKey, plan.comment);
    const transition = await findTransition(plan.issueKey, plan.targetStatus);
    await transitionIssue(plan.issueKey, transition.id);
    return `Added blocker comment and moved ${linkIssue(plan.issueKey)} to ${transition.to?.name || plan.targetStatus}.`;
  }

  throw new Error(`Unsupported Jira action: ${plan.action}`);
}

async function getProjectIssuesSummary() {
  const jql = `project = ${jiraProjectKey} AND statusCategory != Done ORDER BY priority DESC, updated DESC`;
  const issues = await searchIssues(jql, 10);

  if (!issues.length) {
    return ["**Live Jira summary**", "", `No open tickets found for project ${jiraProjectKey}.`].join("\n");
  }

  return [
    "**Live Jira summary**",
    "",
    ...issues.map(formatIssueLine),
    "",
    `Ask \`jira ${issues[0].key}\` for details on one ticket.`,
  ].join("\n");
}

async function getIssueSummary(issueKey) {
  const issue = await jiraRequest(`/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=summary,status,assignee,priority,updated,description,comment`);
  const fields = issue.fields || {};
  const comments = fields.comment?.comments || [];
  const latestComment = comments.length ? comments[comments.length - 1] : null;

  return [
    `**${issue.key}: ${fields.summary || "Untitled"}**`,
    "",
    `- Status: ${fields.status?.name || "Unknown"}`,
    `- Assignee: ${fields.assignee?.displayName || "Unassigned"}`,
    `- Priority: ${fields.priority?.name || "None"}`,
    `- Updated: ${fields.updated || "Unknown"}`,
    `- Link: ${jiraSiteUrl}/browse/${issue.key}`,
    latestComment ? "" : null,
    latestComment ? `Latest comment: ${plainTextFromAdf(latestComment.body).slice(0, 700) || "(empty comment)"}` : null,
  ].filter(Boolean).join("\n");
}

async function addIssueComment(issueKey, comment) {
  await jiraRequest(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment`, {
    method: "POST",
    body: {
      body: textToAdf(comment),
    },
  });
}

async function findTransition(issueKey, targetStatus) {
  const body = await jiraRequest(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`);
  const normalizedTarget = normalizeStatus(targetStatus);
  const transition = (body.transitions || []).find((candidate) => {
    return normalizeStatus(candidate.name) === normalizedTarget
      || normalizeStatus(candidate.to?.name) === normalizedTarget;
  });

  if (!transition) {
    const available = (body.transitions || []).map((candidate) => `${candidate.name} -> ${candidate.to?.name}`).join(", ");
    throw new Error(`No transition to "${targetStatus}" is available for ${issueKey}. Available transitions: ${available || "none"}`);
  }

  return transition;
}

async function transitionIssue(issueKey, transitionId) {
  await jiraRequest(`/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`, {
    method: "POST",
    body: {
      transition: {
        id: transitionId,
      },
    },
  });
}

async function searchIssues(jql, maxResults) {
  const body = await jiraRequest("/rest/api/3/search/jql", {
    method: "POST",
    body: {
      jql,
      maxResults,
      fields: ["summary", "status", "assignee", "priority", "updated"],
    },
  });

  return body.issues || [];
}

function jiraRequest(path, options = {}) {
  const url = new URL(path, jiraSiteUrl);
  const body = options.body ? JSON.stringify(options.body) : null;

  const requestOptions = {
    hostname: url.hostname,
    path: `${url.pathname}${url.search}`,
    method: options.method || "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${Buffer.from(`${jiraEmail}:${jiraToken}`).toString("base64")}`,
    },
  };

  if (body) {
    requestOptions.headers["Content-Type"] = "application/json";
    requestOptions.headers["Content-Length"] = Buffer.byteLength(body);
  }

  return new Promise((resolve, reject) => {
    const req = https.request(requestOptions, (res) => {
      let responseBody = "";
      res.on("data", (chunk) => {
        responseBody += chunk;
      });
      res.on("end", () => {
        let parsed = {};
        try {
          parsed = responseBody ? JSON.parse(responseBody) : {};
        } catch (_error) {
          parsed = { raw: responseBody };
        }

        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`Jira API returned ${res.statusCode}: ${JSON.stringify(parsed).slice(0, 1000)}`));
          return;
        }

        resolve(parsed);
      });
    });

    req.on("error", reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
}

function hasJiraCredentials() {
  return Boolean(jiraEmail && jiraToken && jiraSiteUrl && jiraProjectKey);
}

function missingJiraCredentialsMessage(issueKey) {
  return [
    issueKey ? `**Jira ${issueKey}**` : "**Live Jira**",
    "",
    "Live Jira is not configured yet. Add these to `.env` and restart the bot:",
    "",
    "```text",
    "ATLASSIAN_EMAIL=your-atlassian-email",
    "ATLASSIAN_API_TOKEN=your-atlassian-api-token",
    "```",
    "",
    "Create the token at https://id.atlassian.com/manage-profile/security/api-tokens",
  ].join("\n");
}

function formatIssueLine(issue) {
  const fields = issue.fields || {};
  return `- ${issue.key} — ${fields.summary || "Untitled"} — ${fields.status?.name || "Unknown"} — ${fields.assignee?.displayName || "Unassigned"} — ${jiraSiteUrl}/browse/${issue.key}`;
}

function linkIssue(issueKey) {
  return `${issueKey}: ${jiraSiteUrl}/browse/${issueKey}`;
}

function normalizeStatus(status) {
  return String(status || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function textToAdf(text) {
  return {
    type: "doc",
    version: 1,
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text,
          },
        ],
      },
    ],
  };
}

function plainTextFromAdf(node) {
  if (!node) {
    return "";
  }

  if (typeof node === "string") {
    return node;
  }

  if (Array.isArray(node)) {
    return node.map(plainTextFromAdf).join("");
  }

  const ownText = node.text || "";
  const childText = node.content ? plainTextFromAdf(node.content) : "";
  const suffix = ["paragraph", "heading", "listItem"].includes(node.type) ? "\n" : "";
  return `${ownText}${childText}${suffix}`;
}

module.exports = {
  handleJiraCommand,
  getLiveBlockers,
  getMyTickets,
  executeJiraWritePlan,
  planJiraWriteCommand,
};
