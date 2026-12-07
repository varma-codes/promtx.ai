# PromptX AI — Deployment, CI/CD & Recovery Guide

## Deployment Steps (Vercel + Supabase)
1. Create a Supabase project and apply migrations `0001` through `0008` in order.
2. Enable Supabase Auth providers and set redirect URLs to `https://<your-domain>/login` and `/dashboard`.
3. Create private Supabase Storage buckets: `avatars`, `rag-documents`, `temp-media`.
4. Configure all required environment variables from `.env.example` in Vercel (keep `SUPABASE_SERVICE_ROLE_KEY`, AI keys, and Razorpay/Stripe secrets server-only).
5. Deploy via GitHub Actions (`.github/workflows/ci.yml`) or `vercel --prod`.
6. Verify `GET /api/health` returns `status: "ok"` and expected readiness flags.

## Backup & Recovery
- **Database:** Enable Daily Backups / Point-in-Time Recovery in Supabase before production launch.
- **Migration Rollback:** Restore from pre-migration `pg_dump` snapshot or revert the latest additive migration.
- **Failed Deployment:** Roll back to the previous immutable Vercel deployment in the Vercel Dashboard.
- **Provider Outage:** Switch `AI_DEFAULT_PROVIDER` in environment settings (`openai` / `gemini` / `anthropic` / `custom`) without code changes.
