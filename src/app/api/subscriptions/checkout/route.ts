import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { getPaymentProvider } from "@/services/payments";

const checkoutSchema = z.object({
  planId: z.enum(["pro", "premium"]),
  billingFrequency: z.enum(["monthly", "yearly"]).default("monthly"),
  provider: z.enum(["razorpay", "stripe"])
});

export async function POST(request: Request) {
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = checkoutSchema.parse(await request.json());
    const env = getServerEnv();

    if (body.provider === "razorpay" && (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)) {
      return apiError(
        "PAYMENT_PROVIDER_NOT_CONFIGURED",
        "Razorpay credentials are not configured in .env.local.",
        503
      );
    }
    if (body.provider === "stripe" && !env.STRIPE_SECRET_KEY) {
      return apiError(
        "PAYMENT_PROVIDER_NOT_CONFIGURED",
        "Stripe credentials are not configured in .env.local.",
        503
      );
    }

    const provider = getPaymentProvider(body.provider);
    const session = await provider.createCheckoutSession({
      userId: user.userId,
      planId: body.planId,
      billingFrequency: body.billingFrequency,
      provider: body.provider,
      successUrl: `${env.NEXT_PUBLIC_APP_URL}/subscription?status=success`,
      cancelUrl: `${env.NEXT_PUBLIC_APP_URL}/pricing?status=canceled`
    });

    return apiSuccess(session, "Checkout session created.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid checkout request.", 400);
    return apiError("PAYMENT_ERROR", err instanceof Error ? err.message : "Checkout failed.", 502);
  }
}
