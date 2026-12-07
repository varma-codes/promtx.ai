import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { CENTRALIZED_PLANS, getCentralizedPlan, getPlanAmount } from "@/config/plans";
import { QuotaExceededError, UsageLimitEngine } from "@/services/subscriptions/usage-engine";
import {
  applyUpgrade,
  evaluatePeriodTransition,
  requestCancellation,
  scheduleDowngrade,
  type SubscriptionRecord
} from "@/services/subscriptions/lifecycle";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature
} from "@/services/payments/razorpay-provider";
import { verifyStripeWebhookSignature } from "@/services/payments/stripe-provider";
import { IdempotentWebhookProcessor } from "@/services/payments/webhook-processor";

// --- 1. SUBSCRIPTION LIFECYCLE ---
test("P8-1. Centralized plans & lifecycle handle upgrades, scheduled downgrades, cancellation, and expiration", () => {
  assert.equal(CENTRALIZED_PLANS.length, 3);
  assert.equal(getPlanAmount(getCentralizedPlan("pro"), "INR", "monthly"), 999);
  assert.equal(getPlanAmount(getCentralizedPlan("pro"), "USD", "monthly"), 15);

  const freeSub: SubscriptionRecord = {
    id: "sub_1",
    userId: "u1",
    planId: "free",
    status: "active",
    billingFrequency: "monthly",
    provider: "manual",
    grantType: "free_tier",
    currentPeriodStart: new Date().toISOString(),
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false
  };

  const proSub = applyUpgrade(freeSub, "pro", "monthly", "razorpay");
  assert.equal(proSub.planId, "pro");
  assert.equal(proSub.grantType, "provider_verified");

  const premSub = applyUpgrade(proSub, "premium", "monthly", "stripe");
  const downgraded = scheduleDowngrade(premSub, "pro");
  assert.equal(downgraded.planId, "premium"); // preserved until period end
  assert.equal(downgraded.pendingPlanId, "pro");

  const afterPeriodDowngrade = evaluatePeriodTransition(
    { ...downgraded, currentPeriodEnd: new Date(Date.now() - 1000).toISOString() },
    new Date()
  );
  assert.equal(afterPeriodDowngrade.planId, "pro");
  assert.equal(afterPeriodDowngrade.pendingPlanId, null);

  const canceled = requestCancellation(proSub);
  assert.equal(canceled.cancelAtPeriodEnd, true);
  const expired = evaluatePeriodTransition(
    { ...canceled, currentPeriodEnd: new Date(Date.now() - 1000).toISOString() },
    new Date()
  );
  assert.equal(expired.status, "expired");
  assert.equal(expired.planId, "free");
});

// --- 2. USAGE LIMIT ENGINE ---
test("P8-2. Usage limit engine enforces plan limits, entitlements, and rolls back failed requests", () => {
  const engine = new UsageLimitEngine();

  // Entitlement check: ultraDepth blocked on Free
  assert.throws(
    () =>
      engine.reserveQuota({
        userId: "u1",
        planId: "free",
        subscriptionStatus: "active",
        category: "prompt",
        feature: "ultraDepth",
        requiredEntitlement: "ultraDepth",
        requestId: "req_ent_1"
      }),
    (e: unknown) => e instanceof QuotaExceededError && e.code === "ENTITLEMENT_REQUIRED"
  );

  // Free image limit is 3
  for (let i = 1; i <= 3; i++) {
    engine.reserveQuota({
      userId: "u1",
      planId: "free",
      subscriptionStatus: "active",
      category: "image",
      feature: "image-to-prompt",
      requestId: `req_img_${i}`
    });
  }

  // 4th image request exceeds Free quota
  assert.throws(
    () =>
      engine.reserveQuota({
        userId: "u1",
        planId: "free",
        subscriptionStatus: "active",
        category: "image",
        feature: "image-to-prompt",
        requestId: "req_img_4"
      }),
    (e: unknown) => e instanceof QuotaExceededError && e.code === "QUOTA_EXCEEDED"
  );

  // Rollback failed operation restores quota
  engine.rollbackReservation("req_img_3");
  assert.equal(engine.getUsageCount("u1", "image"), 2);
});

// --- 3. PAYMENT SIGNATURE VERIFICATION (RAZORPAY & STRIPE) ---
test("P8-3. Razorpay and Stripe HMAC-SHA256 signatures accept valid payloads and reject forged ones", () => {
  const rzpSecret = "rzp_test_secret_123";
  const rzpOrderId = "order_123";
  const rzpPaymentId = "pay_456";
  const validPaySig = crypto
    .createHmac("sha256", rzpSecret)
    .update(`${rzpOrderId}|${rzpPaymentId}`)
    .digest("hex");

  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId: rzpOrderId,
      paymentId: rzpPaymentId,
      signature: validPaySig,
      keySecret: rzpSecret
    }),
    true
  );
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId: rzpOrderId,
      paymentId: rzpPaymentId,
      signature: "forged_sig",
      keySecret: rzpSecret
    }),
    false
  );

  const rawBody = JSON.stringify({ event: "payment.captured", id: "evt_1" });
  const whSecret = "whsec_test_abc";
  const validWhSig = crypto.createHmac("sha256", whSecret).update(rawBody).digest("hex");
  assert.equal(
    verifyRazorpayWebhookSignature({ rawBody, signature: validWhSig, webhookSecret: whSecret }),
    true
  );
  assert.equal(
    verifyRazorpayWebhookSignature({ rawBody, signature: "bad", webhookSecret: whSecret }),
    false
  );

  // Stripe signature
  const ts = Math.floor(Date.now() / 1000);
  const stripeV1 = crypto.createHmac("sha256", whSecret).update(`${ts}.${rawBody}`).digest("hex");
  assert.equal(
    verifyStripeWebhookSignature({
      rawBody,
      signatureHeader: `t=${ts},v1=${stripeV1}`,
      webhookSecret: whSecret
    }),
    true
  );
  assert.equal(
    verifyStripeWebhookSignature({
      rawBody,
      signatureHeader: `t=${ts - 1000},v1=${stripeV1}`,
      webhookSecret: whSecret
    }),
    false
  );
});

// --- 4. WEBHOOK IDEMPOTENCY, AMOUNT VALIDATION & INVOICING ---
test("P8-4. Webhook processor enforces idempotency, rejects wrong amounts, and issues verified invoices", () => {
  const processor = new IdempotentWebhookProcessor();

  const badAmount = processor.process({
    provider: "razorpay",
    eventId: "evt_bad_amt",
    eventType: "payment.succeeded",
    userId: "u1",
    planId: "pro",
    billingFrequency: "monthly",
    transactionId: "pay_bad",
    amount: 1, // wrong amount (expected 999 INR)
    currency: "INR"
  });
  assert.equal(badAmount.status, "rejected");

  const valid = processor.process({
    provider: "razorpay",
    eventId: "evt_ok_1",
    eventType: "payment.succeeded",
    userId: "u1",
    planId: "pro",
    billingFrequency: "monthly",
    transactionId: "pay_ok_1",
    amount: 999,
    currency: "INR"
  });
  assert.equal(valid.status, "processed");
  assert.ok(valid.invoice?.invoiceNumber.startsWith("PX-INV-"));

  // Duplicate event delivery must be ignored
  const dup = processor.process({
    provider: "razorpay",
    eventId: "evt_ok_1",
    eventType: "payment.succeeded",
    userId: "u1",
    planId: "pro",
    billingFrequency: "monthly",
    transactionId: "pay_ok_1",
    amount: 999,
    currency: "INR"
  });
  assert.equal(dup.status, "duplicate_ignored");
});
