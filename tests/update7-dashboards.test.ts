import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregateUserAnalytics,
  aggregateUserOverview
} from "@/services/dashboard/user-dashboard-service";
import {
  getSafeProviderStatuses,
  validateAdminRoleTransition
} from "@/services/admin/admin-service";
import { createAdminOverviewHandler } from "@/app/api/admin/dashboard/overview/handler";
import { createAdminUsersPatchHandler } from "@/app/api/admin/users/handler";

test("D7-1. User dashboard overview aggregates real prompt, favorite, and quota counts", () => {
  const res = aggregateUserOverview({
    prompts: [
      {
        id: "1",
        original_prompt: "A",
        enhanced_prompt: "A+",
        platform_id: "chatgpt",
        category_id: "business",
        source_type: "enhancer",
        is_favorite: true,
        created_at: new Date().toISOString()
      },
      {
        id: "2",
        original_prompt: "B",
        enhanced_prompt: "B+",
        platform_id: "claude",
        category_id: "coding-programming",
        source_type: "voice",
        is_favorite: false,
        created_at: new Date().toISOString()
      }
    ],
    usageRows: [{ usage_category: "prompt", quantity: 5, created_at: new Date().toISOString() }],
    planId: "free",
    folderCount: 2,
    favoriteTemplateCount: 1
  });

  assert.equal(res.stats.savedPrompts, 2);
  assert.equal(res.stats.favoritePrompts, 1);
  assert.equal(res.stats.totalPromptsEnhanced, 1);
  assert.equal(res.stats.remainingMonthlyUsage, 25);
  assert.equal(res.stats.currentPlan, "Free");
  assert.equal(res.recentPrompts.length, 2);
});

test("D7-2. User analytics computes platform/category/feature breakdowns and handles empty state", () => {
  const empty = aggregateUserAnalytics({ prompts: [], usageRows: [], planId: "free" });
  assert.equal(empty.totals.totalPrompts, 0);
  assert.equal(empty.dailyTrend.length, 0);

  const today = new Date().toISOString();
  const res = aggregateUserAnalytics({
    prompts: [
      {
        id: "1",
        original_prompt: "A",
        enhanced_prompt: "A+",
        platform_id: "chatgpt",
        category_id: "business",
        source_type: "enhancer",
        created_at: today
      },
      {
        id: "2",
        original_prompt: "B",
        enhanced_prompt: "B+",
        platform_id: "chatgpt",
        category_id: "marketing",
        source_type: "image",
        created_at: today
      }
    ],
    usageRows: [{ usage_category: "prompt", quantity: 2, created_at: today }],
    planId: "pro"
  });

  assert.equal(res.totals.promptsToday, 2);
  assert.equal(res.byPlatform.chatgpt, 2);
  assert.equal(res.byCategory.marketing, 1);
  assert.equal(res.byFeature.image, 1);
  assert.equal(res.totals.remainingAllowance, 498);
});

test("D7-3. Admin APIs reject unauthenticated (401) and non-admin users (403), allow admin (200)", async () => {
  const unauthHandler = createAdminOverviewHandler({ getUser: async () => null });
  const unauthRes = await unauthHandler();
  assert.equal(unauthRes.status, 401);

  const userHandler = createAdminOverviewHandler({
    getUser: async () => ({ userId: "u1", role: "user", accountStatus: "active" })
  });
  const userRes = await userHandler();
  assert.equal(userRes.status, 403);

  const adminHandler = createAdminOverviewHandler({
    getUser: async () => ({ userId: "a1", role: "admin", accountStatus: "active" })
  });
  const adminRes = await adminHandler();
  assert.equal(adminRes.status, 200);
});

test("D7-4. Admin user management prevents removing the last administrator and logs valid actions", async () => {
  const check = validateAdminRoleTransition({
    actorUserId: "a1",
    targetUserId: "a1",
    currentTargetRole: "admin",
    newRole: "user",
    totalAdminCount: 1
  });
  assert.equal(check.allowed, false);

  const handler = createAdminUsersPatchHandler({
    getUser: async () => ({ userId: "a1", role: "admin", accountStatus: "active" })
  });

  const blocked = await handler(
    new Request("http://localhost:3000/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: "a1",
        action: "assign_role",
        currentTargetRole: "admin",
        newRole: "user",
        totalAdminCount: 1
      })
    })
  );
  assert.equal(blocked.status, 409);

  const allowed = await handler(
    new Request("http://localhost:3000/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: "u2",
        action: "suspend"
      })
    })
  );
  assert.equal(allowed.status, 200);
});

test("D7-5. Provider status helper never exposes API keys", () => {
  const statuses = getSafeProviderStatuses();
  assert.equal(statuses.length, 4);
  const serialized = JSON.stringify(statuses);
  assert.ok(!serialized.includes("OPENAI_API_KEY"));
});
