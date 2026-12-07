import { getServerEnv } from "@/config/env";
import { apiError, apiSuccess } from "@/lib/api/response";
import { logEvent } from "@/lib/logger";
import { verifyRazorpayWebhookSignature } from "@/services/payments/razorpay-provider";
import { verifyStripeWebhookSignature } from "@/services/payments/stripe-provider";
import {
  persistWebhookOutcome,
  sharedWebhookProcessor,
  type WebhookEventPayload
} from "@/services/payments/webhook-processor";

function mapRazorpayEventType(eventName?: string): WebhookEventPayload["eventType"] | null {
  switch (eventName) {
    case "payment.captured":
    case "order.paid":
      return "payment.succeeded";
    case "payment.failed":
      return "payment.failed";
    case "refund.created":
    case "refund.processed":
      return "refund.created";
    case "subscription.cancelled":
      return "subscription.canceled";
    default:
      return null;
  }
}

function mapStripeEventType(eventName?: string): WebhookEventPayload["eventType"] | null {
  switch (eventName) {
    case "checkout.session.completed":
    case "payment_intent.succeeded":
    case "invoice.payment_succeeded":
      return "payment.succeeded";
    case "payment_intent.payment_failed":
    case "invoice.payment_failed":
      return "payment.failed";
    case "charge.refunded":
      return "refund.created";
    case "customer.subscription.deleted":
      return "subscription.canceled";
    default:
      return null;
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const env = getServerEnv();
  const razorpaySig = request.headers.get("x-razorpay-signature");
  const stripeSig = request.headers.get("stripe-signature");

  if (razorpaySig) {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      return apiError("WEBHOOK_NOT_CONFIGURED", "Razorpay webhook secret not configured.", 503);
    }
    if (!verifyRazorpayWebhookSignature({ rawBody, signature: razorpaySig, webhookSecret: env.RAZORPAY_WEBHOOK_SECRET })) {
      logEvent("warn", "razorpay_webhook_invalid_signature");
      return apiError("INVALID_SIGNATURE", "Invalid Razorpay webhook signature.", 401);
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return apiError("INVALID_JSON", "Invalid Razorpay webhook JSON payload.", 400);
    }

    const mappedType = mapRazorpayEventType(typeof parsed.event === "string" ? parsed.event : undefined);
    if (!mappedType) {
      return apiSuccess({ status: "ignored", event: parsed.event }, "Unhandled Razorpay event ignored.");
    }

    const paymentEntity = (parsed?.payload as Record<string, Record<string, Record<string, unknown>>> | undefined)?.payment?.entity || {};
    const notes = (paymentEntity.notes as Record<string, string> | undefined) || {};
    const payload: WebhookEventPayload = {
      provider: "razorpay",
      eventId: String(parsed?.event_id || paymentEntity.id || ""),
      eventType: mappedType,
      userId: String(notes.userId || ""),
      planId: (notes.planId as WebhookEventPayload["planId"]) || "pro",
      billingFrequency: (notes.billingFrequency as WebhookEventPayload["billingFrequency"]) || "monthly",
      transactionId: String(paymentEntity.id || ""),
      amount: Number(paymentEntity.amount || 0) / 100,
      currency: "INR"
    };
    const outcome = sharedWebhookProcessor.process(payload);
    await persistWebhookOutcome(payload, outcome);
    return apiSuccess(outcome, "Razorpay webhook processed.");
  }

  if (stripeSig) {
    if (!env.STRIPE_WEBHOOK_SECRET) {
      return apiError("WEBHOOK_NOT_CONFIGURED", "Stripe webhook secret not configured.", 503);
    }
    if (!verifyStripeWebhookSignature({ rawBody, signatureHeader: stripeSig, webhookSecret: env.STRIPE_WEBHOOK_SECRET })) {
      logEvent("warn", "stripe_webhook_invalid_signature");
      return apiError("INVALID_SIGNATURE", "Invalid Stripe webhook signature.", 401);
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return apiError("INVALID_JSON", "Invalid Stripe webhook JSON payload.", 400);
    }

    const mappedType = mapStripeEventType(typeof parsed.type === "string" ? parsed.type : undefined);
    if (!mappedType) {
      return apiSuccess({ status: "ignored", event: parsed.type }, "Unhandled Stripe event ignored.");
    }

    const obj = ((parsed?.data as Record<string, unknown> | undefined)?.object as Record<string, unknown> | undefined) || {};
    const meta = (obj.metadata as Record<string, string> | undefined) || {};
    const payload: WebhookEventPayload = {
      provider: "stripe",
      eventId: String(parsed?.id || ""),
      eventType: mappedType,
      userId: String(meta.userId || obj.client_reference_id || ""),
      planId: (meta.planId as WebhookEventPayload["planId"]) || "pro",
      billingFrequency: (meta.billingFrequency as WebhookEventPayload["billingFrequency"]) || "monthly",
      transactionId: String(obj.payment_intent || obj.id || ""),
      amount: Number(obj.amount_total ?? obj.amount ?? 0) / 100,
      currency: "USD"
    };
    const outcome = sharedWebhookProcessor.process(payload);
    await persistWebhookOutcome(payload, outcome);
    return apiSuccess(outcome, "Stripe webhook processed.");
  }

  return apiError("MISSING_SIGNATURE", "Missing provider webhook signature header.", 400);
}
