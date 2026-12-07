# PromptX AI — Database Migrations & Backup Guide

## Migration Order
Run migrations sequentially in Supabase SQL Editor or via `supabase db push`:
1. `0001_foundation_extensions.sql` — Enables `pgcrypto` and `vector`.
2. `0002_prompts_and_usage.sql` — Creates `prompts` and `ai_usage_logs`.
3. `0003_advanced_features_and_rls.sql` — Creates `prompt_versions`, `prompt_comparisons`, `builder_drafts`, and RLS policies.
4. `0004_library_history_org_i18n.sql` — Creates `prompt_folders`, `prompt_templates`, `template_favorites`, `user_preferences`, and extends `prompts`.
5. `0005_rag_intelligence_engine.sql` — Creates `rag_categories`, `rag_knowledge_sources`, `rag_document_versions`, `rag_document_chunks` (`vector(1536)` + `tsvector`), `rag_ingestion_jobs`, `rag_retrieval_logs`, `rag_settings`, and `match_rag_chunks_hybrid`.
6. `0006_consolidated_backend_architecture.sql` — Creates `profiles`, `user_roles`, `user_activity`, `prompt_tags`, `ai_providers`, `ai_models`, `ai_request_logs`, `subscription_plans`, `user_subscriptions`, `usage_records`, `payment_transactions`, `admin_audit_logs`, `system_settings`, `feature_flags`, `notification_records`, RLS policies, and `handle_new_user()` trigger.

## Backups
- Automated daily backups are **not** active until enabled in your hosted Supabase project dashboard (Point-in-Time Recovery / Daily Backups).
- Before applying any migration in production, run `pg_dump --schema-only` and `pg_dump --data-only` to capture a restorable snapshot.
