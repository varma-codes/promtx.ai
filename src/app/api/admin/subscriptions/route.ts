import { apiSuccess } from "@/lib/api/response";
import { createAdminGuard } from "@/lib/auth/admin-guard";
import { CENTRALIZED_PLANS } from "@/config/plans";
import { getServerEnv } from "@/config/env";

const verifyAdmin = createAdminGuard();

export async function GET() {
  const auth = await verifyAdmin();
  if (!auth.ok) return auth.response;

  const env = getServerEnv();
  return apiSuccess(
    {
      plans: CENTRALIZED_PLANS,
      paymentProviders: {
        razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
        stripeConfigured: Boolean(env.STRIPE_SECRET_KEY)
      }
    },
    "Admin subscription configuration retrieved."
  );
}
