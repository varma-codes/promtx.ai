import { apiSuccess } from "@/lib/api/response";
import { SUBSCRIPTION_PLANS } from "@/services/subscriptions/subscription-service";

export async function GET() {
  return apiSuccess(SUBSCRIPTION_PLANS, "Subscription plans retrieved.");
}
