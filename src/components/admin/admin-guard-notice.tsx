import { ModuleStatusBanner } from "@/components/layout/module-status-banner";

export function AdminGuardNotice() {
  return (
    <ModuleStatusBanner
      moduleName="Admin Dashboard & RBAC"
      description="Role-based access control, template management, RAG knowledge ingestion, and usage analytics will be implemented in the Admin update."
    />
  );
}
