import {
  CENTRALIZED_PLANS,
  getCentralizedPlan,
  type CentralizedPlanConfig,
  type PlanId,
  type UsageCategory
} from "@/config/plans";

export type SubscriptionPlan = {
  id: PlanId;
  name: string;
  description: string;
  monthlyPriceUsd: number;
  monthlyPriceInr: number;
  yearlyPriceUsd: number;
  yearlyPriceInr: number;
  monthlyPromptLimit: number;
  monthlyRagLimit: number;
  allowances: CentralizedPlanConfig["allowances"];
  entitlements: CentralizedPlanConfig["entitlements"];
  features: string[];
};

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = CENTRALIZED_PLANS.map((p) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  monthlyPriceUsd: p.monthlyPriceUsd,
  monthlyPriceInr: p.monthlyPriceInr,
  yearlyPriceUsd: p.yearlyPriceUsd,
  yearlyPriceInr: p.yearlyPriceInr,
  monthlyPromptLimit: p.allowances.prompt,
  monthlyRagLimit: p.allowances.rag,
  allowances: p.allowances,
  entitlements: p.entitlements,
  features: p.features
}));

export function getPlanById(id: string): SubscriptionPlan {
  const found = SUBSCRIPTION_PLANS.find((p) => p.id === id);
  return found ?? SUBSCRIPTION_PLANS[0];
}

export function getCurrentBillingPeriod(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function isWithinUsageQuota(params: {
  planId: string;
  currentUsageCount: number;
  usageCategory: UsageCategory;
}): { allowed: boolean; limit: number; remaining: number } {
  const plan = getCentralizedPlan(params.planId);
  const limit = plan.allowances[params.usageCategory] ?? plan.allowances.prompt;
  const remaining = Math.max(0, limit - params.currentUsageCount);
  return {
    allowed: params.currentUsageCount < limit,
    limit,
    remaining
  };
}
