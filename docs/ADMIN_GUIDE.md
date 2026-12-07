# PromptX AI — Administrator Guide

- **Access:** Requires an authenticated account whose `user_roles.role` is `'admin'` (or email listed in `ADMIN_EMAILS`). All `/api/admin/*` endpoints enforce `createAdminGuard()`.
- **User Management:** Search/filter users, suspend/reactivate accounts, and assign roles (protected against removing the last administrator).
- **RAG Knowledge Management:** Upload PDF, DOCX, TXT, MD, CSV (max 10 MB) or approved HTTPS URLs, monitor background ingestion jobs, reprocess sources, and inspect retrieval latency.
- **Provider & System Health:** View safe provider configuration status (never exposes API keys), system health checks, and immutable admin audit logs.
