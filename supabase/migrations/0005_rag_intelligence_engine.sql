-- PromptX AI — Update 5 Migration: Advanced RAG Intelligence Engine

CREATE TABLE IF NOT EXISTS public.rag_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.rag_categories (id, name, description, is_system) VALUES
  ('general-ai-prompting', 'General AI Prompting', 'Core prompting patterns and best practices.', true),
  ('chatgpt', 'ChatGPT', 'OpenAI ChatGPT prompting guidance.', true),
  ('google-gemini', 'Google Gemini', 'Google Gemini prompting and multimodal guidance.', true),
  ('claude', 'Claude', 'Anthropic Claude XML and long-context guidance.', true),
  ('google-antigravity', 'Google Antigravity', 'Agentic engineering workflows.', true),
  ('github-copilot', 'GitHub Copilot', 'IDE coding assistance patterns.', true),
  ('cursor', 'Cursor', 'Multi-file editing and codebase context.', true),
  ('midjourney', 'Midjourney', 'Midjourney visual descriptors and flags.', true),
  ('dalle', 'DALL·E', 'DALL·E natural-language image prompts.', true),
  ('image-generation', 'Image Generation', 'General visual composition and lighting.', true),
  ('video-generation', 'Video Generation', 'Temporal motion and camera direction.', true),
  ('programming-coding', 'Programming and Coding', 'Software architecture, testing, and debugging.', true),
  ('education', 'Education', 'Pedagogy, study guides, and tutoring.', true),
  ('research', 'Research', 'Academic synthesis and methodology.', true),
  ('business', 'Business', 'Strategy, product specs, and operations.', true),
  ('marketing', 'Marketing', 'Positioning, campaigns, and conversion.', true),
  ('seo', 'SEO', 'Search intent and semantic structure.', true),
  ('content-creation', 'Content Creation', 'Scripts, newsletters, and storytelling.', true),
  ('productivity', 'Productivity', 'Workflows, planning, and SOPs.', true),
  ('custom-knowledge', 'Custom Knowledge', 'Administrator-curated domain knowledge.', true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.rag_knowledge_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  file_name_or_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES public.rag_categories(id),
  platform_id TEXT,
  description TEXT,
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  access_scope TEXT NOT NULL DEFAULT 'public' CHECK (access_scope IN ('public', 'private', 'admin')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'reprocessing')),
  version INTEGER NOT NULL DEFAULT 1,
  checksum TEXT NOT NULL,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (checksum, owner_id)
);

CREATE TABLE IF NOT EXISTS public.rag_document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.rag_knowledge_sources(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  checksum TEXT NOT NULL,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  embedding_model TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rag_document_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.rag_knowledge_sources(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  document_title TEXT NOT NULL,
  category_id TEXT NOT NULL,
  platform_id TEXT,
  heading TEXT,
  page_number INTEGER,
  source_url TEXT,
  source_version INTEGER NOT NULL DEFAULT 1,
  access_scope TEXT NOT NULL DEFAULT 'public',
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  embedding_model TEXT NOT NULL,
  embedding_version TEXT NOT NULL DEFAULT 'v1',
  embedding vector(1536),
  fts tsvector GENERATED ALWAYS AS (to_tsvector('english', chunk_text)) STORED,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_id, source_version, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_embedding_hnsw
  ON public.rag_document_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_fts ON public.rag_document_chunks USING GIN(fts);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_category ON public.rag_document_chunks(category_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_platform ON public.rag_document_chunks(platform_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_scope ON public.rag_document_chunks(access_scope, owner_id);

CREATE TABLE IF NOT EXISTS public.rag_ingestion_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL REFERENCES public.rag_knowledge_sources(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.rag_retrieval_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  category_id TEXT,
  platform_id TEXT,
  search_method TEXT NOT NULL,
  reranking_used BOOLEAN NOT NULL DEFAULT false,
  result_count INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rag_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Hybrid Search RPC using Cosine Similarity + PostgreSQL FTS + RRF
CREATE OR REPLACE FUNCTION public.match_rag_chunks_hybrid(
  query_text TEXT,
  query_embedding vector(1536),
  filter_category TEXT DEFAULT NULL,
  filter_platform TEXT DEFAULT NULL,
  requesting_user_id UUID DEFAULT NULL,
  match_count INTEGER DEFAULT 8,
  similarity_threshold FLOAT DEFAULT 0.25,
  rrf_k INTEGER DEFAULT 60
)
RETURNS TABLE (
  id UUID,
  source_id UUID,
  chunk_index INTEGER,
  chunk_text TEXT,
  document_title TEXT,
  category_id TEXT,
  platform_id TEXT,
  heading TEXT,
  page_number INTEGER,
  source_url TEXT,
  source_version INTEGER,
  vector_score FLOAT,
  keyword_score FLOAT,
  fused_score FLOAT
)
LANGUAGE sql STABLE
AS $$
  WITH authorized_chunks AS (
    SELECT c.*
    FROM public.rag_document_chunks c
    JOIN public.rag_knowledge_sources s ON s.id = c.source_id
    WHERE s.status = 'completed'
      AND c.source_version = s.version
      AND (
        c.access_scope = 'public'
        OR (c.access_scope = 'private' AND c.owner_id = requesting_user_id)
      )
      AND (filter_category IS NULL OR c.category_id = filter_category)
      AND (filter_platform IS NULL OR c.platform_id IS NULL OR c.platform_id = filter_platform)
  ),
  vec AS (
    SELECT
      ac.id,
      (1 - (ac.embedding <=> query_embedding))::FLOAT AS v_score,
      ROW_NUMBER() OVER (ORDER BY ac.embedding <=> query_embedding) AS v_rank
    FROM authorized_chunks ac
    WHERE ac.embedding IS NOT NULL
      AND (1 - (ac.embedding <=> query_embedding)) >= similarity_threshold
    LIMIT 30
  ),
  kw AS (
    SELECT
      ac.id,
      ts_rank_cd(ac.fts, websearch_to_tsquery('english', query_text))::FLOAT AS k_score,
      ROW_NUMBER() OVER (ORDER BY ts_rank_cd(ac.fts, websearch_to_tsquery('english', query_text)) DESC) AS k_rank
    FROM authorized_chunks ac
    WHERE ac.fts @@ websearch_to_tsquery('english', query_text)
    LIMIT 30
  )
  SELECT
    ac.id,
    ac.source_id,
    ac.chunk_index,
    ac.chunk_text,
    ac.document_title,
    ac.category_id,
    ac.platform_id,
    ac.heading,
    ac.page_number,
    ac.source_url,
    ac.source_version,
    COALESCE(vec.v_score, 0)::FLOAT AS vector_score,
    COALESCE(kw.k_score, 0)::FLOAT AS keyword_score,
    (
      COALESCE(1.0 / (rrf_k + vec.v_rank), 0.0) +
      COALESCE(1.0 / (rrf_k + kw.k_rank), 0.0)
    )::FLOAT AS fused_score
  FROM authorized_chunks ac
  LEFT JOIN vec ON vec.id = ac.id
  LEFT JOIN kw ON kw.id = ac.id
  WHERE vec.id IS NOT NULL OR kw.id IS NOT NULL
  ORDER BY fused_score DESC
  LIMIT match_count;
$$;

ALTER TABLE public.rag_knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_ingestion_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rag_retrieval_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authorized read of RAG sources"
  ON public.rag_knowledge_sources FOR SELECT
  USING (access_scope = 'public' OR owner_id = auth.uid());

CREATE POLICY "Authorized read of RAG chunks"
  ON public.rag_document_chunks FOR SELECT
  USING (access_scope = 'public' OR owner_id = auth.uid());
