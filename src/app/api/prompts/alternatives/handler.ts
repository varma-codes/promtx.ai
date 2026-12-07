import { createGuardedPostHandler, type GuardedPostDeps } from "@/lib/api/guarded-post";
import { generateAlternativePrompts } from "@/services/ai/alternatives-service";

export function createAlternativesPostHandler(deps: GuardedPostDeps = {}) {
  return createGuardedPostHandler(
    "alternatives",
    (body, d) => generateAlternativePrompts(body, { llmService: d.llmService, ragService: d.ragService }),
    deps
  );
}
