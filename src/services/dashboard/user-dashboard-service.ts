import { getPlanById, isWithinUsageQuota } from "@/services/subscriptions/subscription-service";

export interface PromptRowSummary {
  id: string;
  title?: string | null;
  original_prompt: string;
  enhanced_prompt: string;
  platform_id: string;
  category_id: string;
  source_type?: string | null;
  quality_score?: number | null;
  is_favorite?: boolean | null;
  folder_id?: string | null;
  created_at: string;
}

export interface UsageRowSummary {
  usage_category: string;
  quantity: number;
  created_at: string;
}

export function aggregateUserOverview(params: {
  prompts: PromptRowSummary[];
  usageRows: UsageRowSummary[];
  planId: string;
  folderCount: number;
  favoriteTemplateCount: number;
}) {
  const totalSavedPrompts = params.prompts.length;
  const favoritePrompts = params.prompts.filter((p) => Boolean(p.is_favorite)).length;
  const enhancedPrompts = params.prompts.filter(
    (p) => !p.source_type || p.source_type === "enhancer"
  ).length;
  const totalGeneratedUsage = params.usageRows.reduce((acc, r) => acc + (r.quantity || 0), 0);

  const plan = getPlanById(params.planId);
  const quota = isWithinUsageQuota({
    planId: plan.id,
    currentUsageCount: totalGeneratedUsage,
    usageCategory: "prompt"
  });

  return {
    stats: {
      totalPromptsGenerated: Math.max(totalSavedPrompts, totalGeneratedUsage),
      totalPromptsEnhanced: enhancedPrompts,
      savedPrompts: totalSavedPrompts,
      favoritePrompts,
      remainingMonthlyUsage: quota.remaining,
      monthlyLimit: quota.limit,
      currentPlan: plan.name,
      planId: plan.id,
      folderCount: params.folderCount,
      favoriteTemplateCount: params.favoriteTemplateCount
    },
    recentPrompts: params.prompts.slice(0, 6)
  };
}

export function aggregateUserAnalytics(params: {
  prompts: PromptRowSummary[];
  usageRows: UsageRowSummary[];
  planId: string;
}) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthPrefix = now.toISOString().slice(0, 7);

  const promptsToday = params.prompts.filter((p) => p.created_at.startsWith(todayStr)).length;
  const promptsThisMonth = params.prompts.filter((p) => p.created_at.startsWith(monthPrefix)).length;

  const byPlatform: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byFeature: Record<string, number> = {};
  const byDate: Record<string, number> = {};

  for (const p of params.prompts) {
    byPlatform[p.platform_id] = (byPlatform[p.platform_id] || 0) + 1;
    byCategory[p.category_id] = (byCategory[p.category_id] || 0) + 1;
    const feat = p.source_type || "enhancer";
    byFeature[feat] = (byFeature[feat] || 0) + 1;
    const day = p.created_at.slice(0, 10);
    byDate[day] = (byDate[day] || 0) + 1;
  }

  const totalUsage = params.usageRows.reduce((acc, r) => acc + (r.quantity || 0), 0);
  const quota = isWithinUsageQuota({
    planId: params.planId,
    currentUsageCount: totalUsage,
    usageCategory: "prompt"
  });

  return {
    totals: {
      totalPrompts: params.prompts.length,
      promptsThisMonth,
      promptsToday,
      remainingAllowance: quota.remaining,
      monthlyLimit: quota.limit
    },
    byPlatform,
    byCategory,
    byFeature,
    dailyTrend: Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date, count }))
  };
}
