const crypto = require("crypto");
const { TurnContext } = require("botbuilder");

const subscriptions = new Map();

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

  return subscriptions.get(id);
}

function unsubscribeConversation(context) {
  const id = context.activity.conversation?.id;
  if (!id) {
    return false;
  }
  return subscriptions.delete(id);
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

module.exports = {
  listSubscriptions,
  notifySubscribers,
  subscribeConversation,
  unsubscribeConversation,
  verifyWebhookSecret,
};
