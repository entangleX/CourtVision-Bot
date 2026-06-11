const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { TurnContext } = require("botbuilder");

const subscriptions = new Map();
const subscriptionsPath = getSubscriptionsPath();

loadSubscriptions();

function subscribeConversation(context) {
  const reference = TurnContext.getConversationReference(context.activity);
  const id = context.activity.conversation?.id;
  const name = context.activity.conversation?.name || context.activity.conversation?.conversationType || "Teams chat";

  if (!id) {
    throw new Error("Cannot subscribe this conversation because Teams did not provide a conversation id.");
  }

  subscriptions.set(id, {
    id,
    name,
    reference,
    subscribedAt: new Date().toISOString(),
  });
  saveSubscriptions();

  return subscriptions.get(id);
}

function unsubscribeConversation(context) {
  const id = context.activity.conversation?.id;
  if (!id) {
    return false;
  }
  const removed = subscriptions.delete(id);
  if (removed) {
    saveSubscriptions();
  }
  return removed;
}

function listSubscriptions() {
  return [...subscriptions.values()];
}

async function notifySubscribers(adapter, message) {
  const appId = process.env.MicrosoftAppId;
  const targets = listSubscriptions();
  const results = [];

  for (const target of targets) {
    try {
      await adapter.continueConversationAsync(appId, target.reference, async (context) => {
        await context.sendActivity(message);
      });
      results.push({ id: target.id, ok: true });
    } catch (error) {
      console.error("[notifySubscribers]", target.id, error);
      results.push({ id: target.id, ok: false, error: error.message });
    }
  }

  return results;
}

function verifyWebhookSecret(req) {
  const expected = process.env.WEBHOOK_SECRET;
  if (!expected) {
    return true;
  }

  const provided = req.get("x-courtvision-secret")
    || req.get("x-hub-signature-256")
    || req.query.secret;

  if (!provided) {
    return false;
  }

  if (provided.startsWith("sha256=")) {
    const actual = `sha256=${crypto.createHmac("sha256", expected).update(req.rawBody || "").digest("hex")}`;
    return timingSafeEqual(actual, provided);
  }

  return timingSafeEqual(expected, provided);
}

function timingSafeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) {
    return false;
  }
  return crypto.timingSafeEqual(left, right);
}

function getSubscriptionsPath() {
  const dataDir = process.env.SUBSCRIPTION_STORE_DIR
    || process.env.DATA_DIR
    || path.join(os.tmpdir(), "teams-project-update-bot");
  return path.join(dataDir, "subscriptions.json");
}

function loadSubscriptions() {
  try {
    if (!fs.existsSync(subscriptionsPath)) {
      return;
    }

    const items = JSON.parse(fs.readFileSync(subscriptionsPath, "utf8"));
    for (const item of Array.isArray(items) ? items : []) {
      if (item?.id && item?.reference) {
        subscriptions.set(item.id, item);
      }
    }
  } catch (error) {
    console.error("[subscriptions] failed to load store", error);
  }
}

function saveSubscriptions() {
  try {
    fs.mkdirSync(path.dirname(subscriptionsPath), { recursive: true });
    fs.writeFileSync(subscriptionsPath, JSON.stringify(listSubscriptions(), null, 2));
  } catch (error) {
    console.error("[subscriptions] failed to save store", error);
  }
}

module.exports = {
  listSubscriptions,
  notifySubscribers,
  subscribeConversation,
  unsubscribeConversation,
  verifyWebhookSecret,
};
