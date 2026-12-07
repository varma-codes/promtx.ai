import { getServerEnv } from "@/config/env";
import type { PaymentProviderId, PaymentService } from "./payment.interface";
import { RazorpayPaymentProvider } from "./razorpay-provider";
import { StripePaymentProvider } from "./stripe-provider";
import type { FetchLike } from "@/services/ai/providers";

export function getPaymentProvider(
  providerId: PaymentProviderId,
  fetchImpl?: FetchLike
): PaymentService {
  const env = getServerEnv();
  if (providerId === "razorpay") {
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      throw new Error(
        "Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local."
      );
    }
    return new RazorpayPaymentProvider({
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      fetchImpl
    });
  }

  if (!env.STRIPE_SECRET_KEY) {
    throw new Error(
      "Stripe credentials are not configured. Set STRIPE_SECRET_KEY in .env.local."
    );
  }
  return new StripePaymentProvider({
    secretKey: env.STRIPE_SECRET_KEY,
    fetchImpl
  });
}

export * from "./payment.interface";
export * from "./razorpay-provider";
export * from "./stripe-provider";
export * from "./invoice-service";
export * from "./webhook-processor";
