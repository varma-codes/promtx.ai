-- PromptX AI — Update 1 Foundation Migration
-- Enables core PostgreSQL extensions required for Auth, UUIDs, and future pgvector RAG.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Note: Core application tables (profiles, prompts, prompt_versions, templates,
-- rag_documents, rag_chunks, subscriptions, usage_logs) will be added in subsequent updates.
