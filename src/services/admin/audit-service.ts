import { logEvent } from "@/lib/logger";

export interface AdminAuditEntry {
  id: string;
  adminUserId: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

const auditBuffer: AdminAuditEntry[] = [];

export function recordAdminAudit(params: {
  adminUserId: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
}): AdminAuditEntry {
  const entry: AdminAuditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    adminUserId: params.adminUserId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    details: params.details,
    createdAt: new Date().toISOString()
  };
  auditBuffer.push(entry);
  logEvent("info", "admin_audit", {
    adminUserId: entry.adminUserId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId
  });
  return entry;
}

export function listRecentAdminAudits(): readonly AdminAuditEntry[] {
  return auditBuffer;
}
