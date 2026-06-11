require("dotenv").config();

const express = require("express");
const { CloudAdapter } = require("botbuilder");
const { ConfigurationBotFrameworkAuthentication } = require("botbuilder-core");
const { ProjectUpdateBot } = require("./bot");
const packageJson = require("../package.json");
const { notifySubscribers, verifyWebhookSecret } = require("./notifications");
const { formatGitHubWebhook, formatJiraWebhook } = require("./webhooks");

const port = process.env.PORT || 8080;

const botFrameworkAuthentication = new ConfigurationBotFrameworkAuthentication(process.env);
const adapter = new CloudAdapter(botFrameworkAuthentication);

adapter.onTurnError = async (context, error) => {
  console.error("[onTurnError]", error);
  await context.sendActivity("I hit an error while handling that. Check the Cloud Run logs for details.");
};

const server = express();
server.use(express.json({
  verify: (req, _res, buffer) => {
    req.rawBody = buffer;
  },
}));

const bot = new ProjectUpdateBot();

server.get("/", async (_req, res) => {
  res.send({
    ok: true,
    service: "teams-project-update-bot",
    version: packageJson.version,
    messagingEndpoint: "/api/messages",
    webhookEndpoints: ["/webhooks/github", "/webhooks/jira"],
  });
});

server.get("/privacy", async (_req, res) => {
  res.type("text/plain").send("This bot only processes messages sent to it and configured project metadata.");
});

server.get("/terms", async (_req, res) => {
  res.type("text/plain").send("Use this bot for internal project updates. Do not send secrets or sensitive data in chat.");
});

server.post("/api/messages", async (req, res) => {
  console.log(`[api/messages] ${new Date().toISOString()} activity=${req.body?.type || "unknown"}`);

  try {
    await adapter.process(req, res, async (context) => {
      console.log(`[turn] type=${context.activity.type} text=${JSON.stringify(context.activity.text || "")}`);
      await bot.run(context);
    });
  } catch (error) {
    console.error("[api/messages] failed", error);
    if (!res.headersSent) {
      res.status(500).send("Bot failed to process activity.");
    }
  }
});

server.post("/webhooks/github", async (req, res) => {
  if (!verifyWebhookSecret(req)) {
    res.status(401).send({ ok: false, error: "Invalid webhook secret." });
    return;
  }

  const event = req.get("x-github-event") || "github";
  const message = formatGitHubWebhook(event, req.body || {});
  const results = await notifySubscribers(adapter, message);
  res.send({ ok: true, event, notified: results.length, results });
});

server.post("/webhooks/jira", async (req, res) => {
  if (!verifyWebhookSecret(req)) {
    res.status(401).send({ ok: false, error: "Invalid webhook secret." });
    return;
  }

  const message = formatJiraWebhook(req.body || {});
  const results = await notifySubscribers(adapter, message);
  res.send({ ok: true, notified: results.length, results });
});

const listener = server.listen(port, () => {
  console.log(`Teams bot listening on port ${port}`);
});

const keepAlive = setInterval(() => {}, 2147483647);

process.on("SIGTERM", () => {
  clearInterval(keepAlive);
  listener.close(() => process.exit(0));
});

process.on("SIGINT", () => {
  clearInterval(keepAlive);
  listener.close(() => process.exit(0));
});
