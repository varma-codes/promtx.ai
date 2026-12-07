# PromptX AI — Technical Architecture

## Frontend
- **Framework:** Next.js 14 App Router (`src/app/`), React 18, TypeScript strict mode.
- **Design System:** Dark obsidian & neon cyan/blue/violet palette (`src/app/globals.css`), reusable primitives (`src/components/ui/`), Framer Motion (`MotionSection`, `Dialog`) with `prefers-reduced-motion` support, and lazy-loaded Three.js / React Three Fiber AI Core (`src/components/three/`).

## Backend & Database
- **API Layer:** Standardized `{ success, data/error, message }` envelopes (`src/lib/api/response.ts`), Zod validation, sliding-window rate limiting, and structured secret-redacting logging (`src/lib/logger.ts`).
- **Database:** 8 sequential PostgreSQL/Supabase migrations (`supabase/migrations/0001`–`0008`) with Row Level Security (RLS), `pgvector` HNSW index, `tsvector` GIN index, `match_rag_chunks_hybrid` RRF RPC, and `consume_usage_quota` atomic RPC.

## AI, RAG & Payments
- **AI Providers:** Provider-independent `LLMService`, `VisionService`, `SpeechTranscriptionService`, `EmbeddingService`, and `RerankingService` behind `src/services/ai/` and `src/services/rag/`.
- **Payments:** `RazorpayPaymentProvider` and `StripePaymentProvider` with constant-time HMAC-SHA256 signature verification and idempotent webhook processing (`src/services/payments/`).
