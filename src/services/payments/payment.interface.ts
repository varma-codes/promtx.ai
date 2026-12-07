import type { BillingFrequency, PlanId } from "@/config/plans";

export type PaymentProviderId = "razorpay" | "stripe";

export interface CheckoutSessionInput {
  userId: string;
  planId: PlanId;
  billingFrequency: BillingFrequency;
  provider: PaymentProviderId;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionOutput {
  provider: PaymentProviderId;
  sessionId: string;
  orderId?: string;
  amount: number;
  currency: "INR" | "USD";
  checkoutUrl?: string;
  /** Public key ID for Razorpay client checkout (never secret key) */
  publicKeyId?: string;
}

export interface PaymentVerificationInput {
  provider: PaymentProviderId;
  userId: string;
  planId: PlanId;
  billingFrequency: BillingFrequency;
  orderId?: string;
  paymentId: string;
  signature: string;
  expectedAmount: number;
  expectedCurrency: "INR" | "USD";
}

export interface PaymentService {
  readonly providerId: PaymentProviderId;
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutput>;
}
