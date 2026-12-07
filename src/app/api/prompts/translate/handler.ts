import { createGuardedPostHandler, type GuardedPostDeps } from "@/lib/api/guarded-post";
import { translatePromptText } from "@/services/ai/language-service";

export function createTranslatePostHandler(deps: GuardedPostDeps = {}) {
  return createGuardedPostHandler(
    "translate",
    (body, d) => translatePromptText(body, { llmService: d.llmService }),
    deps
  );
}
