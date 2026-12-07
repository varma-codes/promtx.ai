import crypto from "node:crypto";
import { getCentralizedPlan, getPlanAmount } from "@/config/plans";
import type { CheckoutSessionInput, CheckoutSessionOutput, PaymentService } from "./payment.interface";
import type { FetchLike } from "@/services/ai/providers";

export function verifyStripeWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string;
  webhookSecret: string;
  toleranceSeconds?: number;
}): boolean {
  if (!params.rawBody || !params.signatureHeader || !params.webhookSecret) {
    return false;
  }

  const parts = Object.fromEntries(
    params.signatureHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const timestamp = Number(parts.t);
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;

  const tolerance = params.toleranceSeconds ?? 300;
  if (Math.abs(Math.floor(Date.now() / 1000) - timestamp) > tolerance) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(`${timestamp}.${params.rawBody}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(v1, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export class StripePaymentProvider implements PaymentService {
  readonly providerId = "stripe" as const;

  constructor(
    private readonly config: {
      secretKey: string;
      fetchImpl?: FetchLike;
    }
  ) {}

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    const plan = getCentralizedPlan(input.planId);
    const amountUsd = getPlanAmount(plan, "USD", input.billingFrequency);
    if (amountUsd <= 0) {
      throw new Error("Cannot create a Stripe checkout session for a free plan.");
    }

    const amountCents = Math.round(amountUsd * 100);
    const fetchFn = this.config.fetchImpl ?? fetch;

    const form = new URLSearchParams({
      mode: "payment",
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      client_reference_id: input.userId,
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][product_data][name]": `PromptX AI ${plan.name} (${input.billingFrequency})`,
      "line_items[0][price_data][unit_amount]": String(amountCents),
      "line_items[0][quantity]": "1",
      "metadata[userId]": input.userId,
      "metadata[planId]": input.planId,
      "metadata[billingFrequency]": input.billingFrequency
    });

    const response = await fetchFn("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${this.config.secretKey}`
      },
      body: form.toString()
    });

    if (!response.ok) {
      const errTxt = await response.text().catch(() => "");
      throw new Error(`Stripe checkout failed (HTTP ${response.status}): ${errTxt.slice(0, 200)}`);
    }

    const session = await response.json();
    return {
      provider: "stripe",
      sessionId: String(session.id),
      amount: amountUsd,
      currency: "USD",
      checkoutUrl: session.url ? String(session.url) : undefined
    };
  }
}
