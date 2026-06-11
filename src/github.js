const https = require("https");

async function getGitHubSummary() {
  const repo = process.env.GITHUB_REPO || "entangleX/CourtVision";
  const token = process.env.GITHUB_TOKEN;

  if (!token) {
    return [
      "**GitHub summary**",
      "",
      `Repo: https://github.com/${repo}`,
      "",
      "Live GitHub lookup is not enabled yet. Add `GITHUB_TOKEN` in Cloud Run or `.env` to summarize open pull requests and issues.",
    ].join("\n");
  }

  const [pulls, issues] = await Promise.all([
    githubRequest(`/repos/${repo}/pulls?state=open&per_page=5`, token),
    githubRequest(`/repos/${repo}/issues?state=open&per_page=5`, token),
  ]);

  const pullLines = pulls.length
    ? pulls.map((pr) => `- #${pr.number} ${pr.title} (${pr.user.login})`).join("\n")
    : "- No open pull requests.";

  const issueOnly = issues.filter((issue) => !issue.pull_request);
  const issueLines = issueOnly.length
    ? issueOnly.map((issue) => `- #${issue.number} ${issue.title} (${issue.user.login})`).join("\n")
    : "- No open issues.";

  return [
    "**GitHub summary**",
    "",
    `Repo: https://github.com/${repo}`,
    "",
    "**Open PRs**",
    pullLines,
    "",
    "**Open issues**",
    issueLines,
  ].join("\n");
}

function githubRequest(path, token) {
  const options = {
    hostname: "api.github.com",
    path,
    method: "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "teams-project-update-bot",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`GitHub API returned ${res.statusCode}: ${body}`));
          return;
        }
        resolve(JSON.parse(body));
      });
    });

    req.on("error", reject);
    req.end();
  });
}

module.exports = { getGitHubSummary };
