import crypto from "node:crypto";
import { getCentralizedPlan, getPlanAmount } from "@/config/plans";
import type { CheckoutSessionInput, CheckoutSessionOutput, PaymentService } from "./payment.interface";
import type { FetchLike } from "@/services/ai/providers";

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.orderId || !params.paymentId || !params.signature || !params.keySecret) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", params.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  if (!params.rawBody || !params.signature || !params.webhookSecret) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", params.webhookSecret)
    .update(params.rawBody)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export class RazorpayPaymentProvider implements PaymentService {
  readonly providerId = "razorpay" as const;

  constructor(
    private readonly config: {
      keyId: string;
      keySecret: string;
      fetchImpl?: FetchLike;
    }
  ) {}

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput> {
    const plan = getCentralizedPlan(input.planId);
    const amountInr = getPlanAmount(plan, "INR", input.billingFrequency);
    if (amountInr <= 0) {
      throw new Error("Cannot create a Razorpay order for a free plan.");
    }

    const amountPaise = Math.round(amountInr * 100);
    const fetchFn = this.config.fetchImpl ?? fetch;
    const auth = Buffer.from(`${this.config.keyId}:${this.config.keySecret}`).toString("base64");

    const response = await fetchFn("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `px_${input.userId.slice(0, 8)}_${Date.now()}`,
        notes: {
          userId: input.userId,
          planId: input.planId,
          billingFrequency: input.billingFrequency
        }
      })
    });

    if (!response.ok) {
      const errTxt = await response.text().catch(() => "");
      throw new Error(`Razorpay order creation failed (HTTP ${response.status}): ${errTxt.slice(0, 200)}`);
    }

    const order = await response.json();
    return {
      provider: "razorpay",
      sessionId: String(order.id),
      orderId: String(order.id),
      amount: amountInr,
      currency: "INR",
      publicKeyId: this.config.keyId
    };
  }
}
