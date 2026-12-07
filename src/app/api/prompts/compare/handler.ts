import { createGuardedPostHandler, type GuardedPostDeps } from "@/lib/api/guarded-post";
import { comparePrompts } from "@/services/ai/comparison-service";

export function createComparePostHandler(deps: GuardedPostDeps = {}) {
  return createGuardedPostHandler(
    "compare",
    (body, d) => comparePrompts(body, { llmService: d.llmService, ragService: d.ragService }),
    deps
  );
}
