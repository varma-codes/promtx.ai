# PromptX AI

PromptX AI is an AI Prompt Enhancer SaaS platform built with Next.js 14, TypeScript, Tailwind CSS, Framer Motion, Three.js / React Three Fiber, Supabase (PostgreSQL + Auth + Storage + `pgvector`), and a provider-agnostic AI & RAG architecture.

## Core Capabilities
- **AI Prompt Studio (`/enhance`):** 10 AI platforms, 10 user categories, 15 styles (including Custom), 4 depths (Quick, Standard, Deep, Ultra), 8-dimension Quality Score, 3 Alternative Prompts, Before/After Comparison, and Interactive Refinement with immutable version history.
- **Multimodal & Tools:** Image-to-Prompt (`/image-to-prompt`), Voice-to-Prompt (`/voice-to-prompt`), Prompt Comparison (`/compare`), Custom Prompt Builder (`/builder`), Prompt Library (`/library`), Prompt History (`/history`), Organization (`/organize`), and Multi-language Support (EN, TE, HI, TA, KN, ML).
- **RAG Intelligence Engine:** PDF/DOCX/TXT/MD/CSV/URL ingestion, heading-aware chunking, embeddings, hybrid vector + FTS RRF retrieval, optional reranking, prompt-injection isolation, and source citations.
- **Dashboards, Subscriptions & Security:** User Dashboard (`/dashboard`), Admin Console (`/admin`), Pricing (`/pricing`), Free/Pro/Premium plans, atomic usage quotas, and Razorpay/Stripe HMAC-SHA256 verification.

## Quick Start
```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_*, AI provider key(s), and payment keys
npm install
npm run typecheck
npm test
npm run dev
```

## Documentation
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [API Reference](docs/API_REFERENCE.md)
- [User Guide](docs/USER_GUIDE.md)
- [Admin Guide](docs/ADMIN_GUIDE.md)
- [Deployment, Backup & Recovery](docs/DEPLOYMENT_AND_RECOVERY.md)
- [Privacy & Retention Policy](docs/PRIVACY_AND_RETENTION.md)
