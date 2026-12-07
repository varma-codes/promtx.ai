import {
  getCentralizedPlan,
  type PlanEntitlements,
  type PlanId,
  type UsageCategory
} from "@/config/plans";
import { getCurrentBillingPeriod } from "./subscription-service";

export class QuotaExceededError extends Error {
  constructor(
    public readonly code: "QUOTA_EXCEEDED" | "ENTITLEMENT_REQUIRED" | "SUBSCRIPTION_EXPIRED",
    message: string,
    public readonly statusCode: number = 403
  ) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

export interface UsageLedgerEntry {
  userId: string;
  category: UsageCategory;
  feature: string;
  billingPeriod: string;
  requestId: string;
  quantity: number;
  status: "reserved" | "completed" | "rolled_back";
  createdAt: string;
}

export class UsageLimitEngine {
  private readonly counters = new Map<string, number>();
  private readonly ledger: UsageLedgerEntry[] = [];

  private key(userId: string, category: UsageCategory, billingPeriod: string): string {
    return `${userId}:${category}:${billingPeriod}`;
  }

  getUsageCount(userId: string, category: UsageCategory, billingPeriod = getCurrentBillingPeriod()): number {
    return this.counters.get(this.key(userId, category, billingPeriod)) ?? 0;
  }

  getLedger(userId?: string): UsageLedgerEntry[] {
    return userId ? this.ledger.filter((e) => e.userId === userId) : [...this.ledger];
  }

  reserveQuota(params: {
    userId: string;
    planId: PlanId;
    subscriptionStatus: string;
    periodEndIso?: string | null;
    category: UsageCategory;
    feature: string;
    requiredEntitlement?: keyof PlanEntitlements;
    requestId: string;
    quantity?: number;
  }): { billingPeriod: string; remaining: number; limit: number } {
    const qty = params.quantity ?? 1;
    let effectivePlanId: PlanId = params.planId;

    if (
      params.subscriptionStatus === "expired" ||
      (params.subscriptionStatus === "canceled" &&
        params.periodEndIso &&
        new Date(params.periodEndIso).getTime() < Date.now())
    ) {
      effectivePlanId = "free";
    }

    const plan = getCentralizedPlan(effectivePlanId);

    if (params.requiredEntitlement && !plan.entitlements[params.requiredEntitlement]) {
      throw new QuotaExceededError(
        "ENTITLEMENT_REQUIRED",
        `Upgrade to Pro or Premium to access ${params.feature}.`,
        403
      );
    }

    const billingPeriod = getCurrentBillingPeriod();
    const limit = plan.allowances[params.category];
    const k = this.key(params.userId, params.category, billingPeriod);
    const current = this.counters.get(k) ?? 0;

    if (current + qty > limit) {
      throw new QuotaExceededError(
        "QUOTA_EXCEEDED",
        `Monthly ${params.category} limit (${limit}) reached on your ${plan.name} plan. Upgrade to continue.`,
        429
      );
    }

    this.counters.set(k, current + qty);
    this.ledger.push({
      userId: params.userId,
      category: params.category,
      feature: params.feature,
      billingPeriod,
      requestId: params.requestId,
      quantity: qty,
      status: "reserved",
      createdAt: new Date().toISOString()
    });

    return {
      billingPeriod,
      remaining: limit - (current + qty),
      limit
    };
  }

  markCompleted(requestId: string) {
    const entry = this.ledger.find((e) => e.requestId === requestId);
    if (entry) entry.status = "completed";
  }

  rollbackReservation(requestId: string) {
    const entry = this.ledger.find((e) => e.requestId === requestId);
    if (!entry || entry.status !== "reserved") return;
    entry.status = "rolled_back";
    const k = this.key(entry.userId, entry.category, entry.billingPeriod);
    const current = this.counters.get(k) ?? 0;
    this.counters.set(k, Math.max(0, current - entry.quantity));
  }
}

export const sharedUsageEngine = new UsageLimitEngine();

export async function enforceUserUsageQuota(params: {
  userId: string;
  category: UsageCategory;
  feature: string;
  requiredEntitlement?: keyof PlanEntitlements;
  requestId: string;
}): Promise<{ billingPeriod: string; remaining: number; limit: number; persisted: boolean }> {
  const { createSupabaseAdminClient } = await import("@/lib/supabase/server");
  const adminDb = createSupabaseAdminClient() as unknown as {
    from: (t: string) => {
      select: (c: string) => {
        eq: (k: string, v: string) => {
          single: () => Promise<{
            data: { plan_id?: string; status?: string; current_period_end?: string | null } | null;
          }>;
        };
      };
    };
    rpc: (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{
      data: Array<{ allowed: boolean; current_usage: number; remaining: number }> | null;
      error: { message: string } | null;
    }>;
  } | null;

  if (!adminDb) {
    const res = sharedUsageEngine.reserveQuota({
      userId: params.userId,
      planId: "free",
      subscriptionStatus: "active",
      category: params.category,
      feature: params.feature,
      requiredEntitlement: params.requiredEntitlement,
      requestId: params.requestId
    });
    return { ...res, persisted: false };
  }

  const { data: subRow } = await adminDb
    .from("user_subscriptions")
    .select("plan_id, status, current_period_end")
    .eq("user_id", params.userId)
    .single();

  let effectivePlanId: PlanId = (subRow?.plan_id as PlanId) || "free";
  if (
    subRow?.status === "expired" ||
    (subRow?.status === "canceled" &&
      subRow.current_period_end &&
      new Date(subRow.current_period_end).getTime() < Date.now())
  ) {
    effectivePlanId = "free";
  }

  const plan = getCentralizedPlan(effectivePlanId);
  if (params.requiredEntitlement && !plan.entitlements[params.requiredEntitlement]) {
    throw new QuotaExceededError(
      "ENTITLEMENT_REQUIRED",
      `Upgrade to Pro or Premium to access ${params.feature}.`,
      403
    );
  }

  const billingPeriod = getCurrentBillingPeriod();
  const limit = plan.allowances[params.category];
  const { data: rpcRows, error } = await adminDb.rpc("consume_usage_quota", {
    p_user_id: params.userId,
    p_category: params.category,
    p_billing_period: billingPeriod,
    p_limit: limit,
    p_quantity: 1
  });

  if (error || !rpcRows || rpcRows.length === 0) {
    const res = sharedUsageEngine.reserveQuota({
      userId: params.userId,
      planId: effectivePlanId,
      subscriptionStatus: subRow?.status || "active",
      periodEndIso: subRow?.current_period_end,
      category: params.category,
      feature: params.feature,
      requiredEntitlement: params.requiredEntitlement,
      requestId: params.requestId
    });
    return { ...res, persisted: false };
  }

  const row = rpcRows[0];
  if (!row.allowed) {
    throw new QuotaExceededError(
      "QUOTA_EXCEEDED",
      `Monthly ${params.category} limit (${limit}) reached on your ${plan.name} plan. Upgrade to continue.`,
      429
    );
  }

  return { billingPeriod, remaining: row.remaining, limit, persisted: true };
}
