# PromptX AI — Backend API Reference (Update 6)

Live OpenAPI JSON spec: `GET /api/docs`

All standardized endpoints return:
- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`

## Endpoint Summary
- **System:** `GET /api/health`, `GET /api/platforms`, `GET /api/categories`, `GET /api/docs`
- **Auth & User:** `GET /api/auth/session`, `POST /api/auth/logout`, `POST /api/auth/reset-password`, `GET/PATCH /api/user/profile`, `GET/PATCH /api/user/preferences`
- **Prompt AI Studio:** `POST /api/prompts/enhance`, `POST /api/prompts/alternatives`, `POST /api/prompts/refine`, `POST /api/prompts/compare`, `POST /api/prompts/image-to-prompt`, `POST /api/prompts/voice-to-prompt`, `POST /api/prompts/translate`, `POST /api/prompts/save`
- **Library, History & Organization:** `GET/POST /api/templates`, `GET/PUT/DELETE /api/templates/[id]`, `GET /api/history`, `GET/PATCH/DELETE /api/history/[id]`, `GET/POST /api/folders`, `PATCH/DELETE /api/folders/[id]`, `GET/POST /api/tags`, `PATCH/DELETE /api/tags/[id]`, `POST /api/builder/drafts`
- **RAG Engine:** `POST /api/rag/knowledge/upload`, `POST /api/rag/knowledge/url`, `GET /api/rag/knowledge`, `GET/DELETE /api/rag/knowledge/[id]`, `POST /api/rag/knowledge/[id]/reprocess`, `POST /api/rag/search`, `POST /api/rag/retrieve`, `GET /api/rag/jobs`, `GET /api/rag/jobs/[id]`, `GET/PATCH /api/rag/settings`, `GET /api/rag/analytics`
- **Subscriptions (Prepared for Update 8):** `GET /api/subscriptions/plans`, `GET /api/subscriptions/current`, `GET /api/usage`, `POST /api/subscriptions/checkout` (`501/503`), `POST /api/subscriptions/webhook` (`501`)
