import { createGuardedPostHandler, type GuardedPostDeps } from "@/lib/api/guarded-post";
import { refinePrompt } from "@/services/ai/refinement-service";

export function createRefinePostHandler(deps: GuardedPostDeps = {}) {
  return createGuardedPostHandler(
    "refine",
    (body, d) => refinePrompt(body, { llmService: d.llmService, ragService: d.ragService }),
    deps
  );
}
