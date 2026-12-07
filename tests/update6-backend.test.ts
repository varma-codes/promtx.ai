import test from "node:test";
import assert from "node:assert/strict";
import { apiError, apiSuccess } from "@/lib/api/response";
import { assertActiveUser, assertAdminUser, AuthError } from "@/lib/auth/auth-service";
import { BackgroundJobQueue } from "@/services/jobs/job-queue";
import { buildUserScopedPath } from "@/services/storage/storage-service";
import {
  getPlanById,
  isWithinUsageQuota,
  SUBSCRIPTION_PLANS
} from "@/services/subscriptions/subscription-service";
import { recordAdminAudit } from "@/services/admin/audit-service";
import { createNotification, getUserNotifications } from "@/services/notifications/notification-service";
import { logEvent } from "@/lib/logger";

test("B6-1. Standard API response helpers return consistent success and error envelopes", async () => {
  const okRes = apiSuccess({ id: "123" }, "Created", 201);
  assert.equal(okRes.status, 201);
  const okJson = await okRes.json();
  assert.equal(okJson.success, true);
  assert.equal(okJson.data.id, "123");
  assert.equal(okJson.message, "Created");

  const errRes = apiError("VALIDATION_ERROR", "Bad input", 400);
  assert.equal(errRes.status, 400);
  const errJson = await errRes.json();
  assert.equal(errJson.success, false);
  assert.equal(errJson.error.code, "VALIDATION_ERROR");
});

test("B6-2. Auth & role guards block unauthenticated, suspended, and non-admin escalation attempts", () => {
  assert.throws(
    () => assertActiveUser(null),
    (e: unknown) => e instanceof AuthError && e.statusCode === 401
  );

  assert.throws(
    () =>
      assertActiveUser({
        userId: "u1",
        role: "user",
        accountStatus: "suspended"
      }),
    (e: unknown) => e instanceof AuthError && e.code === "ACCOUNT_DISABLED" && e.statusCode === 403
  );

  assert.throws(
    () =>
      assertAdminUser({
        userId: "u1",
        role: "user",
        accountStatus: "active"
      }),
    (e: unknown) => e instanceof AuthError && e.code === "FORBIDDEN" && e.statusCode === 403
  );

  const admin = assertAdminUser({
    userId: "admin1",
    role: "admin",
    accountStatus: "active"
  });
  assert.equal(admin.role, "admin");
});

test("B6-3. Background job queue handles deduplication, retries, and failure tracking", async () => {
  const queue = new BackgroundJobQueue();
  const first = queue.enqueue({ type: "rag_ingest", payload: { doc: 1 }, dedupeKey: "doc:1", maxAttempts: 3 });
  assert.equal(first.duplicate, false);

  const dup = queue.enqueue({ type: "rag_ingest", payload: { doc: 1 }, dedupeKey: "doc:1" });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.job.id, first.job.id);

  let runs = 0;
  const completed = await queue.run(first.job.id, async () => {
    runs++;
    if (runs < 2) throw new Error("Transient failure");
  });
  assert.equal(completed.status, "completed");
  assert.equal(completed.attempts, 2);

  const failing = queue.enqueue({ type: "rag_ingest", payload: { doc: 2 }, maxAttempts: 2 });
  const failed = await queue.run(failing.job.id, async () => {
    throw new Error("Permanent failure");
  });
  assert.equal(failed.status, "failed");
  assert.equal(failed.attempts, 2);
});

test("B6-4. Storage path builder isolates user scope and sanitizes traversal characters", () => {
  const path = buildUserScopedPath("user-123", "../../secret file.pdf");
  assert.ok(path.startsWith("user-123/"));
  assert.ok(!path.includes(".."));
});

test("B6-5. Subscription plans and usage quotas enforce Free/Pro/Premium limits", () => {
  assert.deepEqual(
    SUBSCRIPTION_PLANS.map((p) => p.id),
    ["free", "pro", "premium"]
  );
  assert.equal(getPlanById("pro").monthlyPromptLimit, 500);
  assert.equal(isWithinUsageQuota({ planId: "free", currentUsageCount: 29, usageCategory: "prompt" }).allowed, true);
  assert.equal(isWithinUsageQuota({ planId: "free", currentUsageCount: 30, usageCategory: "prompt" }).allowed, false);
});

test("B6-6. Structured logger redacts secrets and audit/notification services record events", () => {
  const captured: string[] = [];
  const origLog = console.log;
  console.log = (msg: string) => captured.push(msg);
  try {
    logEvent("info", "test_event", { apiKey: "sk-secret", password: "123", safeField: "ok" });
  } finally {
    console.log = origLog;
  }
  assert.ok(captured[0].includes("[REDACTED]"));
  assert.ok(!captured[0].includes("sk-secret"));
  assert.ok(captured[0].includes("ok"));

  const audit = recordAdminAudit({
    adminUserId: "admin-1",
    action: "UPDATE_SETTINGS",
    targetType: "rag_settings"
  });
  assert.equal(audit.action, "UPDATE_SETTINGS");

  createNotification({ userId: "u1", title: "Welcome", message: "Account ready" });
  assert.equal(getUserNotifications("u1").length, 1);
});
