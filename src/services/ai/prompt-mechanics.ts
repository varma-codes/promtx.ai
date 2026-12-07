import type { ZodType } from "zod";
import { sanitizeRetrievedSnippet } from "@/services/rag/security";
import type { RAGDocumentChunk } from "@/services/rag/rag.interface";
import type { EnhancementDepth, PlatformConfig } from "@/types";
import { AIServiceError } from "./errors";

function extractBalancedJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return null;
}

/**
 * Parses and schema-validates JSON returned by an LLM, tolerating markdown
 * code fences or brief surrounding prose while strictly enforcing structure.
 */
export function parseStructuredJsonOutput<T>(
  rawText: string,
  schema: ZodType<T>,
  contextLabel = "AI output"
): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const extracted = extractBalancedJsonObject(cleaned);
    if (!extracted) {
      throw new AIServiceError(
        "AI_MALFORMED_OUTPUT",
        `The AI model returned malformed JSON for ${contextLabel}.`,
        502
      );
    }
    try {
      parsed = JSON.parse(extracted);
    } catch {
      throw new AIServiceError(
        "AI_MALFORMED_OUTPUT",
        `The AI model returned malformed JSON for ${contextLabel}.`,
        502
      );
    }
  }

  const validation = schema.safeParse(parsed);
  if (!validation.success) {
    throw new AIServiceError(
      "AI_OUTPUT_VALIDATION_FAILED",
      `${contextLabel} failed structural validation: ${validation.error.issues[0]?.message ?? "invalid fields"}`,
      502
    );
  }

  return validation.data;
}

/**
 * Formats platform-specific structural rules derived from actual platform
 * modality and capability flags so text, code, image, and video prompts stay idiomatic.
 */
export function formatPlatformDirectives(platform?: PlatformConfig): string {
  if (!platform) {
    return "Use clean, portable Markdown sections (Role, Objective, Requirements, Constraints, Expected Output) without proprietary syntax.";
  }

  const directives: string[] = [
    `Target Platform: ${platform.name} (${platform.vendor}, modality: ${platform.modality})`,
    `Guidance: ${platform.formattingGuidance.join(" ")}`,
    `Recommended structure: ${platform.recommendedStructure.join(" -> ")}`
  ];

  const caps = platform.capabilities;
  if (caps.supportsStructuredXmlTags) {
    directives.push(
      "Syntax rule: Wrap primary sections in clean XML tags (e.g., <role>, <context>, <instructions>, <constraints>, <output_format>) because this platform parses XML delimiters natively."
    );
  } else if (caps.supportsParameterFlags) {
    directives.push(
      "Syntax rule: Write a cohesive visual prompt leading with subject, environment, lighting, composition, and medium; append only valid Midjourney flags (e.g., --ar, --stylize, --no) when appropriate and omit conversational Role/Persona boilerplate."
    );
  } else if (caps.supportsTemporalMotionCues) {
    directives.push(
      "Syntax rule: Write natural-language video direction covering shot framing, subject action over time, camera movement, lighting/atmosphere, and pacing/audio; omit conversational Role/Markdown boilerplate and proprietary flags."
    );
  } else if (platform.modality === "image") {
    directives.push(
      "Syntax rule: Describe the scene in vivid natural language (subject, setting, art direction, lighting, framing, legible text if needed); do NOT use Midjourney --flags or conversational Role/Persona boilerplate."
    );
  } else if (platform.modality === "code") {
    directives.push(
      "Syntax rule: Ground instructions in concrete files/symbols, architecture boundaries, edge cases, error handling, and verifiable test/build checks; avoid XML wrapper tags unless explicitly requested."
    );
  } else {
    directives.push(
      "Syntax rule: Use clean Markdown headings or labeled sections without XML wrapper tags unless the task explicitly involves XML/HTML."
    );
  }

  return directives.join("\n");
}

const DEPTH_SPECIFICATIONS: Record<EnhancementDepth, string> = {
  quick:
    "Depth calibration (Quick): Keep the enhanced prompt tight (typically 1–3 focused sentences or one compact block). Clarify ambiguities, preserve every concrete requirement, and omit multi-section boilerplate.",
  standard:
    "Depth calibration (Standard): Produce a balanced, scannable prompt with clear task framing, essential context/audience, concrete constraints, and an explicit output format.",
  deep:
    "Depth calibration (Deep): Perform thorough intent analysis and structure the prompt into distinct labeled sections covering objective, audience/context, detailed requirements, constraints, quality criteria, and expected output format.",
  ultra:
    "Depth calibration (Ultra): Produce an exhaustive, production-grade specification. Surface implicit assumptions or missing inputs concisely (using clear [bracketed placeholders] only where user-specific data is unknown), cover edge cases and failure modes, define strict verification/quality criteria, and apply full platform-native formatting."
};

export function getDepthSpecification(depth: EnhancementDepth): string {
  return DEPTH_SPECIFICATIONS[depth];
}

/**
 * Sanitizes, deduplicates, and wraps all retrieved RAG chunks in isolated
 * <retrieved_reference> blocks up to a safe character budget.
 */
export function assembleUntrustedRagContext(
  chunks: RAGDocumentChunk[],
  maxChars = 6000
): string {
  if (chunks.length === 0) return "";

  const seen = new Set<string>();
  const blocks: string[] = [];
  let usedChars = 0;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const { sanitized } = sanitizeRetrievedSnippet(chunk.content);
    const safeBody = sanitized
      .replace(/<\/?retrieved_reference[^>]*>/gi, "[redacted-tag]")
      .trim();

    if (!safeBody) continue;
    const fingerprint = safeBody.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);

    const title = String(chunk.metadata.documentTitle || "Knowledge Source").replace(/"/g, "'");
    const heading = chunk.metadata.heading
      ? ` heading="${String(chunk.metadata.heading).replace(/"/g, "'")}"`
      : "";
    const block = `<retrieved_reference index="${i + 1}" source="${title}"${heading}>\n${safeBody}\n</retrieved_reference>`;

    if (usedChars + block.length > maxChars && blocks.length > 0) {
      break;
    }

    blocks.push(block);
    usedChars += block.length + 2;
  }

  return blocks.join("\n\n");
}
