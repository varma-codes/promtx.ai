import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, AuthError, getAuthenticatedUserFromSupabase } from "@/lib/auth/auth-service";
import { verifyRazorpayPaymentSignature } from "@/services/payments/razorpay-provider";
import { persistWebhookOutcome, sharedWebhookProcessor } from "@/services/payments/webhook-processor";
import { getCentralizedPlan, getPlanAmount } from "@/config/plans";

const verifySchema = z.object({
  provider: z.literal("razorpay"),
  planId: z.enum(["pro", "premium"]),
  billingFrequency: z.enum(["monthly", "yearly"]).default("monthly"),
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().min(1)
});

export async function POST(request: Request) {
  try {
    const user = assertActiveUser(await getAuthenticatedUserFromSupabase());
    const body = verifySchema.parse(await request.json());
    const env = getServerEnv();

    if (!env.RAZORPAY_KEY_SECRET) {
      return apiError("PAYMENT_PROVIDER_NOT_CONFIGURED", "Razorpay secret not configured.", 503);
    }

    const validSig = verifyRazorpayPaymentSignature({
      orderId: body.orderId,
      paymentId: body.paymentId,
      signature: body.signature,
      keySecret: env.RAZORPAY_KEY_SECRET
    });

    if (!validSig) {
      return apiError("INVALID_SIGNATURE", "Payment signature verification failed.", 400);
    }

    const plan = getCentralizedPlan(body.planId);
    const amount = getPlanAmount(plan, "INR", body.billingFrequency);

    const payload = {
      provider: "razorpay" as const,
      eventId: `verify_${body.paymentId}`,
      eventType: "payment.succeeded" as const,
      userId: user.userId,
      planId: body.planId,
      billingFrequency: body.billingFrequency,
      transactionId: body.paymentId,
      amount,
      currency: "INR" as const
    };
    const outcome = sharedWebhookProcessor.process(payload);

    if (outcome.status === "rejected") {
      return apiError("VERIFICATION_REJECTED", outcome.reason || "Verification failed.", 400);
    }

    await persistWebhookOutcome(payload, outcome);
    return apiSuccess({ verified: true, invoice: outcome.invoice }, "Payment verified.");
  } catch (err) {
    if (err instanceof AuthError) return apiError(err.code, err.message, err.statusCode);
    if (err instanceof z.ZodError) return apiError("VALIDATION_ERROR", err.issues[0]?.message || "Invalid payload.", 400);
    return apiError("INTERNAL_ERROR", "Verification error.", 500);
  }
}
