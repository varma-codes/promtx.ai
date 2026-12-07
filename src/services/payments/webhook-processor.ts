import { getCentralizedPlan, getPlanAmount, type BillingFrequency, type PlanId } from "@/config/plans";
import { getCurrentBillingPeriod } from "@/services/subscriptions/subscription-service";
import { buildVerifiedInvoice, type VerifiedInvoiceData } from "./invoice-service";
import type { PaymentProviderId } from "./payment.interface";

export interface WebhookEventPayload {
  provider: PaymentProviderId;
  eventId: string;
  eventType: "payment.succeeded" | "payment.failed" | "subscription.canceled" | "refund.created";
  userId: string;
  planId: PlanId;
  billingFrequency: BillingFrequency;
  transactionId: string;
  amount: number;
  currency: "INR" | "USD";
}

export interface WebhookProcessingOutcome {
  status: "processed" | "duplicate_ignored" | "rejected";
  reason?: string;
  invoice?: VerifiedInvoiceData;
}

export class IdempotentWebhookProcessor {
  private readonly seenEvents = new Set<string>();
  private readonly seenTransactions = new Set<string>();

  process(event: WebhookEventPayload): WebhookProcessingOutcome {
    const eventKey = `${event.provider}:${event.eventId}`;
    if (this.seenEvents.has(eventKey)) {
      return { status: "duplicate_ignored", reason: "Duplicate webhook event ignored." };
    }

    if (event.eventType === "payment.succeeded") {
      const txKey = `${event.provider}:${event.transactionId}`;
      if (this.seenTransactions.has(txKey)) {
        return { status: "duplicate_ignored", reason: "Transaction already processed." };
      }

      if (!event.userId) {
        return {
          status: "rejected",
          reason: "Missing userId on succeeded payment webhook."
        };
      }

      const plan = getCentralizedPlan(event.planId);
      const expectedAmount = getPlanAmount(plan, event.currency, event.billingFrequency);
      if (expectedAmount <= 0 || Math.abs(event.amount - expectedAmount) > 0.01) {
        return {
          status: "rejected",
          reason: `Amount mismatch: expected ${expectedAmount} ${event.currency}, got ${event.amount} ${event.currency}.`
        };
      }

      this.seenEvents.add(eventKey);
      this.seenTransactions.add(txKey);

      const invoice = buildVerifiedInvoice({
        userId: event.userId,
        transactionId: event.transactionId,
        planId: event.planId,
        billingPeriod: getCurrentBillingPeriod(),
        amount: event.amount,
        currency: event.currency
      });

      return { status: "processed", invoice };
    }

    this.seenEvents.add(eventKey);
    return { status: "processed" };
  }
}

export const sharedWebhookProcessor = new IdempotentWebhookProcessor();

export async function persistWebhookOutcome(
  event: WebhookEventPayload,
  outcome: WebhookProcessingOutcome
): Promise<{ persisted: boolean }> {
  if (outcome.status !== "processed") {
    return { persisted: false };
  }

  const { createSupabaseAdminClient } = await import("@/lib/supabase/server");
  const adminDb = createSupabaseAdminClient() as unknown as {
    from: (t: string) => {
      insert: (r: Record<string, unknown>) => {
        select?: () => { single: () => Promise<{ data: { id?: string } | null; error: { code?: string; message: string } | null }> };
      } & Promise<{ error: { code?: string; message: string } | null }>;
      upsert: (r: Record<string, unknown>, opts?: { onConflict?: string }) => Promise<{ error: { message: string } | null }>;
      update: (r: Record<string, unknown>) => {
        eq: (k: string, v: string) => Promise<{ error: { message: string } | null }>;
      };
    };
  } | null;

  if (!adminDb) return { persisted: false };

  // Record webhook event idempotently (unique on provider, provider_event_id)
  const webhookRes = await adminDb.from("payment_webhook_events").insert({
    provider: event.provider,
    provider_event_id: event.eventId,
    event_type: event.eventType,
    status: "processed"
  });
  if (webhookRes.error?.code === "23505") {
    return { persisted: false };
  }

  if (event.eventType === "payment.succeeded" && event.userId) {
    const now = new Date();
    const periodEnd = new Date(now);
    if (event.billingFrequency === "yearly") {
      periodEnd.setUTCFullYear(periodEnd.getUTCFullYear() + 1);
    } else {
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
    }

    await adminDb.from("payment_transactions").upsert(
      {
        user_id: event.userId,
        plan_id: event.planId,
        provider: event.provider,
        provider_payment_id: event.transactionId || event.eventId,
        amount: event.amount,
        currency: event.currency,
        status: "succeeded"
      },
      { onConflict: "provider,provider_payment_id" }
    );

    await adminDb.from("user_subscriptions").upsert(
      {
        user_id: event.userId,
        plan_id: event.planId,
        status: "active",
        billing_frequency: event.billingFrequency,
        provider: event.provider,
        grant_type: "provider_verified",
        cancel_at_period_end: false,
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
        updated_at: now.toISOString()
      },
      { onConflict: "user_id" }
    );

    if (outcome.invoice) {
      await adminDb.from("invoices").insert({
        invoice_number: outcome.invoice.invoiceNumber,
        user_id: event.userId,
        plan_id: event.planId,
        billing_period: outcome.invoice.billingPeriod,
        amount: outcome.invoice.amount,
        currency: outcome.invoice.currency,
        tax_amount: 0,
        status: outcome.invoice.status,
        issued_at: outcome.invoice.issuedAt
      });
    }
  } else if (event.eventType === "subscription.canceled" && event.userId) {
    await adminDb
      .from("user_subscriptions")
      .update({
        status: "canceled",
        cancel_at_period_end: true,
        canceled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("user_id", event.userId);
  }

  return { persisted: true };
}
