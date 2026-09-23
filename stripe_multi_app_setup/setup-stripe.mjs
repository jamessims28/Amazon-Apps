import Stripe from "stripe";
import "dotenv/config";

const args = new Set(process.argv.slice(2));
const validateOnly = args.has("--validate");
const mode = process.argv.find(x => x.startsWith("--mode="))?.split("=")[1] || "test";

function must(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}
function cents(name) {
  const v = Number(must(name));
  if (!Number.isInteger(v) || v <= 0) throw new Error(`${name} must be a positive integer in cents`);
  return v;
}
function pct(name) {
  const v = Number(must(name));
  if (!Number.isFinite(v) || v < 0 || v > 100) throw new Error(`${name} must be between 0 and 100`);
  return v;
}

const secret = must("STRIPE_SECRET_KEY");
if (mode === "test" && !secret.startsWith("sk_test_")) throw new Error("Test mode requires an sk_test_ Stripe secret key.");
if (mode === "live" && !secret.startsWith("sk_live_")) throw new Error("Live mode requires an sk_live_ Stripe secret key.");

const cfg = {
  landhaul: {
    webhook: must("LANDHAUL_WEBHOOK_URL"),
    platformFeePercent: pct("LANDHAUL_PLATFORM_FEE_PERCENT")
  },
  kidcost: {
    webhook: must("KIDCOST_WEBHOOK_URL"),
    monthly: cents("KIDCOST_MONTHLY_CENTS"),
    annual: cents("KIDCOST_ANNUAL_CENTS"),
    returnUrl: must("KIDCOST_PORTAL_RETURN_URL")
  },
  famjam: {
    webhook: must("FAMJAM_WEBHOOK_URL"),
    monthly: cents("FAMJAM_MONTHLY_CENTS"),
    annual: cents("FAMJAM_ANNUAL_CENTS"),
    returnUrl: must("FAMJAM_PORTAL_RETURN_URL")
  }
};

if (validateOnly) {
  console.log("Configuration validation passed.");
  process.exit(0);
}

const stripe = new Stripe(secret);

async function findOrCreateProduct(name, metadata) {
  const products = await stripe.products.list({active: true, limit: 100});
  const existing = products.data.find(p => p.name === name);
  if (existing) return existing;
  return stripe.products.create({name, metadata});
}

async function findOrCreateRecurringPrice(productId, amount, interval, lookupKey) {
  const prices = await stripe.prices.list({product: productId, active: true, limit: 100});
  const found = prices.data.find(p => p.unit_amount === amount && p.currency === "usd" && p.recurring?.interval === interval);
  if (found) return found;
  return stripe.prices.create({
    product: productId,
    unit_amount: amount,
    currency: "usd",
    recurring: {interval},
    lookup_key: lookupKey,
    metadata: {managed_by: "lmh-stripe-setup"}
  });
}

async function upsertWebhook(url, events, metadata) {
  const endpoints = await stripe.webhookEndpoints.list({limit: 100});
  const existing = endpoints.data.find(e => e.url === url);
  if (existing) {
    return stripe.webhookEndpoints.update(existing.id, {enabled_events: events, metadata});
  }
  return stripe.webhookEndpoints.create({url, enabled_events: events, metadata});
}

async function setupSubscriptions(app, displayName, cfg) {
  const product = await findOrCreateProduct(`${displayName} Premium`, {
    app,
    billing_surface: "web",
    managed_by: "lmh-stripe-setup"
  });
  const monthly = await findOrCreateRecurringPrice(product.id, cfg.monthly, "month", `${app}_premium_monthly`);
  const annual = await findOrCreateRecurringPrice(product.id, cfg.annual, "year", `${app}_premium_annual`);
  const webhook = await upsertWebhook(cfg.webhook, [
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed"
  ], {app, managed_by: "lmh-stripe-setup"});
  return {
    product_id: product.id,
    monthly_price_id: monthly.id,
    annual_price_id: annual.id,
    webhook_endpoint_id: webhook.id,
    portal_return_url: cfg.returnUrl
  };
}

async function setupLandHaul(cfg) {
  const webhook = await upsertWebhook(cfg.webhook, [
    "payment_intent.succeeded",
    "payment_intent.payment_failed",
    "charge.refunded",
    "charge.dispute.created",
    "charge.dispute.closed",
    "account.updated",
    "capability.updated",
    "payout.paid",
    "payout.failed"
  ], {app: "landhaul", managed_by: "lmh-stripe-setup"});
  return {
    connect_model: "destination_charges",
    platform_fee_percent: cfg.platformFeePercent,
    webhook_endpoint_id: webhook.id,
    note: "Connected accounts are onboarded per property owner at runtime; KYC is not automated here."
  };
}

const output = {
  mode,
  created_at: new Date().toISOString(),
  landhaul: await setupLandHaul(cfg.landhaul),
  kidcost: await setupSubscriptions("kidcost", "KidCost", cfg.kidcost),
  famjam: await setupSubscriptions("famjam", "FamJam", cfg.famjam)
};

console.log(JSON.stringify(output, null, 2));
console.log("\nStore webhook signing secrets securely. Do not place them in source or mobile apps.");
