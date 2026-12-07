import type { BillingFrequency, PlanId } from "@/config/plans";

export type SubscriptionStatus =
  | "active"
  | "pending_payment"
  | "payment_failed"
  | "trialing"
  | "past_due"
  | "canceled"
  | "expired";

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: PlanId;
  pendingPlanId?: PlanId | null;
  status: SubscriptionStatus;
  billingFrequency: BillingFrequency;
  provider: "razorpay" | "stripe" | "manual";
  grantType: "provider_verified" | "admin_manual" | "free_tier";
  currentPeriodStart: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt?: string | null;
}

const PLAN_RANK: Record<PlanId, number> = { free: 0, pro: 1, premium: 2 };

export function computeNextPeriodEnd(start: Date, frequency: BillingFrequency): Date {
  const next = new Date(start);
  if (frequency === "yearly") {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

export function applyUpgrade(
  current: SubscriptionRecord,
  newPlanId: PlanId,
  frequency: BillingFrequency,
  provider: "razorpay" | "stripe"
): SubscriptionRecord {
  if (PLAN_RANK[newPlanId] <= PLAN_RANK[current.planId]) {
    throw new Error("Target plan must be higher than the current plan for an upgrade.");
  }
  const now = new Date();
  return {
    ...current,
    planId: newPlanId,
    pendingPlanId: null,
    status: "active",
    billingFrequency: frequency,
    provider,
    grantType: "provider_verified",
    cancelAtPeriodEnd: false,
    canceledAt: null,
    currentPeriodStart: now.toISOString(),
    currentPeriodEnd: computeNextPeriodEnd(now, frequency).toISOString()
  };
}

export function scheduleDowngrade(
  current: SubscriptionRecord,
  targetPlanId: PlanId
): SubscriptionRecord {
  if (PLAN_RANK[targetPlanId] >= PLAN_RANK[current.planId]) {
    throw new Error("Target plan must be lower than the current plan for a downgrade.");
  }
  return {
    ...current,
    pendingPlanId: targetPlanId
  };
}

export function requestCancellation(current: SubscriptionRecord): SubscriptionRecord {
  return {
    ...current,
    cancelAtPeriodEnd: true,
    canceledAt: new Date().toISOString()
  };
}

export function evaluatePeriodTransition(
  current: SubscriptionRecord,
  now = new Date()
): SubscriptionRecord {
  if (!current.currentPeriodEnd) return current;
  const endTs = new Date(current.currentPeriodEnd).getTime();
  if (now.getTime() <= endTs) return current;

  if (current.cancelAtPeriodEnd) {
    return {
      ...current,
      planId: "free",
      pendingPlanId: null,
      status: "expired",
      cancelAtPeriodEnd: false
    };
  }

  if (current.pendingPlanId) {
    const nextEnd = computeNextPeriodEnd(now, current.billingFrequency).toISOString();
    return {
      ...current,
      planId: current.pendingPlanId,
      pendingPlanId: null,
      status: "active",
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: nextEnd
    };
  }

  return current;
}
