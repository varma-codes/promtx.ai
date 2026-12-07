import { USER_CATEGORIES } from "@/config/categories";
import { getPlatformById, SUPPORTED_PLATFORMS } from "@/config/platforms";
import { ENHANCEMENT_DEPTHS, ENHANCEMENT_STYLES, getStyleById } from "@/config/styles-and-depths";
import type {
  AIProviderId,
  CategoryConfig,
  EnhancementDepth,
  EnhancementStyle,
  LLMGenerationInput,
  LLMGenerationOutput,
  PlatformConfig,
  VisionAnalysisInput
} from "@/types";
import type { LLMService, VisionService } from "./provider.interface";

interface ParsedEnhanceInput {
  originalPrompt: string;
  additionalInstructions: string;
  ragSnippets: string[];
  platform?: PlatformConfig;
  category?: CategoryConfig;
  style: EnhancementStyle;
  customStyleInstruction: string;
  depth: EnhancementDepth;
  outputLanguage: string;
}

const DOMAIN_ROLE_MAP: Record<string, string> = {
  "students-education": "Senior Educator & Curriculum Specialist",
  "coding-programming": "Principal Software Architect & Staff Engineer",
  business: "Senior Business Strategist & Operations Lead",
  marketing: "Senior Growth & Brand Copywriter",
  "content-creation": "Senior Creative Director & Content Strategist",
  research: "Principal Research Analyst & Methodologist",
  storytelling: "Master Fiction Author & Narrative Designer",
  "image-generation": "Senior Visual Art Director",
  "video-generation": "Senior Cinematographer & Video Director",
  "general-professional": "Senior Subject-Matter Specialist"
};

const TECH_TERMS_REGEX =
  /\b(React|Next\.js|TypeScript|JavaScript|Python|Node\.js|PostgreSQL|Supabase|SQL|GraphQL|REST|Docker|Kubernetes|Tailwind|Stripe|Razorpay|JWT|OAuth|Webhook|API|Redis|AWS|Vercel|WCAG|SEO|JSON|CSV|Markdown)\b/gi;

function extractQuotedBlock(text: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tripleMatch = text.match(new RegExp(`${escaped}:\\s*\\n"""\\n([\\s\\S]*?)\\n"""`, "i"));
  if (tripleMatch) return tripleMatch[1].trim();
  const lineMatch = text.match(new RegExp(`${escaped}:\\s*(.+)`, "i"));
  return lineMatch ? lineMatch[1].trim() : "";
}

function extractRagSnippets(text: string): string[] {
  const matches = text.matchAll(/<retrieved_reference[^>]*>\s*([\s\S]*?)\s*<\/retrieved_reference>/gi);
  const snippets: string[] = [];
  for (const m of matches) {
    const cleaned = m[1].trim();
    if (cleaned) snippets.push(cleaned);
  }
  return snippets;
}

function cleanPromptInput(raw: string): string {
  const text = raw
    .trim()
    .replace(/^(?:please\s+)?(?:can you|could you|i want you to|help me to|help me|write me)\s+/i, "")
    .replace(/\b(?:stuff|things|something like that|etc\.?)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!text) return raw.trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function detectPlatform(systemPrompt: string): PlatformConfig | undefined {
  const line = systemPrompt.match(/Target Platform:\s*([^\n(]+)/i)?.[1]?.trim().toLowerCase();
  if (!line) return undefined;
  return SUPPORTED_PLATFORMS.find(
    (p) => p.name.toLowerCase() === line || p.id.toLowerCase() === line || line.includes(p.shortName.toLowerCase())
  );
}

function detectCategory(systemPrompt: string): CategoryConfig | undefined {
  const line = systemPrompt.match(/(?:USER CATEGORY|Category):\s*([^\n(]+)/i)?.[1]?.trim().toLowerCase();
  if (!line) return undefined;
  return USER_CATEGORIES.find(
    (c) => c.name.toLowerCase() === line || c.id.toLowerCase() === line || c.shortName.toLowerCase() === line
  );
}

function detectStyle(systemPrompt: string): { style: EnhancementStyle; customStyleInstruction: string } {
  const customMatch = systemPrompt.match(/Custom style requested by user:\s*(.+)/i);
  if (customMatch) {
    return { style: "custom", customStyleInstruction: customMatch[1].trim() };
  }
  const styleLine = systemPrompt.match(/(?:ENHANCEMENT STYLE|Style)(?:\s*\(([^)]+)\)|:\s*([^\n(:]+))/i);
  const rawName = (styleLine?.[1] ?? styleLine?.[2] ?? "professional").trim().toLowerCase();
  const found = ENHANCEMENT_STYLES.find((s) => s.name.toLowerCase() === rawName || s.id === rawName);
  return { style: found?.id ?? "professional", customStyleInstruction: "" };
}

function detectDepth(systemPrompt: string): EnhancementDepth {
  const raw = systemPrompt.match(/ENHANCEMENT DEPTH:\s*([A-Za-z]+)/i)?.[1]?.trim().toLowerCase();
  const found = ENHANCEMENT_DEPTHS.find((d) => d.name.toLowerCase() === raw || d.id === raw);
  return found?.id ?? "standard";
}

function detectOutputLanguage(systemPrompt: string): string {
  const langMatch =
    systemPrompt.match(/improvementSummary in\s+([A-Za-z\u00C0-\u024F\s-]+)\./i) ??
    systemPrompt.match(/Output language:\s*([A-Za-z\u00C0-\u024F\s-]+)\./i);
  return langMatch?.[1]?.trim() || "English";
}

function extractEntities(prompt: string): { techTerms: string[]; numbers: string[]; audienceHint?: string } {
  const techMatches = Array.from(new Set((prompt.match(TECH_TERMS_REGEX) || []).map((t) => t.trim())));
  const numbers = Array.from(new Set(prompt.match(/\b\d+(?:\.\d+)?%?\b/g) || []));
  const audienceMatch = prompt.match(/\bfor\s+(?:a\s+|an\s+|the\s+)?([a-z][a-z\s-]{2,35})(?=[.,;!?]|$)/i);
  return {
    techTerms: techMatches,
    numbers,
    audienceHint: audienceMatch?.[1]?.trim()
  };
}

function inferDetectedTask(cleanedPrompt: string, category?: CategoryConfig): string {
  const trimmed = cleanedPrompt.replace(/[.!?]+$/, "");
  if (trimmed.length <= 90) {
    return trimmed;
  }
  const prefix = category ? `${category.shortName}: ` : "";
  return `${prefix}${trimmed.slice(0, 84).trim()}...`;
}

function buildDomainRequirements(params: {
  cleanedPrompt: string;
  category?: CategoryConfig;
  platform?: PlatformConfig;
  style: EnhancementStyle;
  customStyleInstruction: string;
  depth: EnhancementDepth;
  additionalInstructions: string;
  ragSnippets: string[];
}): string[] {
  const { techTerms, numbers } = extractEntities(params.cleanedPrompt);
  const reqs: string[] = [
    `Primary deliverable: ${params.cleanedPrompt}`
  ];

  if (techTerms.length > 0) {
    reqs.push(`Use and respect the specified technologies/formats: ${techTerms.join(", ")}.`);
  }
  if (numbers.length > 0) {
    reqs.push(`Preserve exact quantitative parameters (${numbers.join(", ")}).`);
  }
  if (params.additionalInstructions) {
    reqs.push(`Additional user requirement: ${params.additionalInstructions}`);
  }

  const catId = params.category?.id ?? "general-professional";
  if (catId === "coding-programming" || params.platform?.modality === "code") {
    reqs.push("Include explicit types/interfaces, input validation, and structured error handling.");
    if (params.depth === "deep" || params.depth === "ultra") {
      reqs.push("Identify affected files/modules, edge cases, and automated verification tests.");
    }
  } else if (catId === "marketing" || catId === "content-creation") {
    reqs.push("Open with a clear hook, highlight concrete user value, and end with an actionable CTA.");
  } else if (catId === "students-education") {
    reqs.push("Explain concepts step by step with concrete examples matched to the learner's level.");
  } else if (catId === "research") {
    reqs.push("Separate verified facts from assumptions and state methodology and evaluation criteria.");
  } else if (catId === "business") {
    reqs.push("Align recommendations with measurable business outcomes, stakeholders, and operational feasibility.");
  } else if (catId === "storytelling") {
    reqs.push("Establish point of view, character motivation, pacing, and vivid sensory detail.");
  }

  if (params.style === "custom" && params.customStyleInstruction) {
    reqs.push(`Style directive: ${params.customStyleInstruction}`);
  } else if (params.style === "seo") {
    reqs.push("Include primary search intent, semantic headings, and metadata recommendations.");
  }

  if (params.ragSnippets.length > 0) {
    const summarySnippet = params.ragSnippets
      .slice(0, 2)
      .map((s) => s.replace(/\s+/g, " ").slice(0, 180))
      .join(" | ");
    reqs.push(`Incorporate reference context where relevant: ${summarySnippet}`);
  }

  return reqs;
}

function formatVisualOrVideoPrompt(input: ParsedEnhanceInput, cleanedPrompt: string): string {
  const isVideo = input.platform?.capabilities.supportsTemporalMotionCues;
  const isMidjourney = input.platform?.capabilities.supportsParameterFlags;
  const styleDesc =
    input.style === "custom" && input.customStyleInstruction
      ? input.customStyleInstruction
      : getStyleById(input.style)?.description.replace(/\.$/, "") ?? "high-detail editorial";

  if (isVideo) {
    const parts = [
      `Medium wide establishing shot transitioning smoothly into a medium close-up: ${cleanedPrompt}`,
      `Camera movement: steady tracking dolly shot with natural motion continuity`,
      `Lighting & atmosphere: cinematic directional lighting, balanced depth, ${styleDesc.toLowerCase()} aesthetic`,
      input.depth === "deep" || input.depth === "ultra"
        ? `Pacing & audio: deliberate 5-second beat progression, subtle ambient environmental soundscape, sharp focus without artifacts`
        : null,
      input.additionalInstructions ? `Additional direction: ${input.additionalInstructions}` : null,
      input.outputLanguage !== "English" ? `Localization/caption language: ${input.outputLanguage}` : null
    ].filter(Boolean);
    return parts.join(". ") + ".";
  }

  if (isMidjourney) {
    const base = [
      cleanedPrompt,
      `composition with clear focal hierarchy and depth of field`,
      `cinematic natural lighting and cohesive color palette`,
      `${styleDesc.toLowerCase()} visual style`,
      input.additionalInstructions || null
    ]
      .filter(Boolean)
      .join(", ");
    const flags = input.depth === "quick" ? "--ar 16:9 --no watermark, blurry" : "--ar 16:9 --stylize 250 --no watermark, distorted text, extra limbs";
    return `${base} ${flags}`;
  }

  // Natural-language Image AI (DALL-E / Imagen / Flux / Universal visual)
  const parts = [
    `Create a detailed visual composition depicting: ${cleanedPrompt}.`,
    `Place the primary subject cleanly in the foreground against a contextually grounded background with balanced rule-of-thirds framing.`,
    `Apply ${styleDesc.toLowerCase()} art direction, natural directional lighting, and a harmonious color palette.`,
    input.depth === "deep" || input.depth === "ultra"
      ? `Ensure crisp textures, realistic proportions, and zero watermarks or unintended text overlays.`
      : null,
    input.additionalInstructions ? `Additional visual requirements: ${input.additionalInstructions}.` : null
  ].filter(Boolean);
  return parts.join(" ");
}

function buildStructuredTextPrompt(input: ParsedEnhanceInput, cleanedPrompt: string): string {
  const catId = input.category?.id ?? "general-professional";
  const role = DOMAIN_ROLE_MAP[catId] ?? "Senior Subject-Matter Specialist";
  const { audienceHint } = extractEntities(cleanedPrompt);
  const audience = audienceHint || (catId === "students-education" ? "Learners seeking clear, structured mastery" : "Intended target audience and stakeholders");
  const styleCfg = getStyleById(input.style);
  const toneLabel =
    input.style === "custom" && input.customStyleInstruction
      ? input.customStyleInstruction
      : `${styleCfg?.name ?? "Professional"} (${styleCfg?.instruction ?? "clear and structured"})`;

  if (input.depth === "quick") {
    const quickLines = [
      `Act as a ${role}. ${cleanedPrompt}${/[.!?]$/.test(cleanedPrompt) ? "" : "."}`,
      `Keep the response focused, unambiguous, and formatted cleanly${input.outputLanguage !== "English" ? ` in ${input.outputLanguage}` : ""}.`,
      input.additionalInstructions ? `Constraint: ${input.additionalInstructions}` : null
    ].filter(Boolean);
    return quickLines.join(" ");
  }

  const requirements = buildDomainRequirements({
    cleanedPrompt,
    category: input.category,
    platform: input.platform,
    style: input.style,
    customStyleInstruction: input.customStyleInstruction,
    depth: input.depth,
    additionalInstructions: input.additionalInstructions,
    ragSnippets: input.ragSnippets
  });

  const constraints: string[] = [
    "Preserve the exact intent and constraints of the request; do not fabricate unsupported facts or APIs.",
    "Avoid filler introductions and keep every section directly actionable."
  ];
  if (catId === "coding-programming" || input.platform?.modality === "code") {
    constraints.push("Keep changes modular, handle error/edge cases explicitly, and include verification steps.");
  }
  if (input.depth === "deep" || input.depth === "ultra") {
    constraints.push("Flag any unstated assumptions explicitly before proceeding with the final output.");
  }
  if (input.outputLanguage !== "English") {
    constraints.push(`Write the final response in ${input.outputLanguage}.`);
  }

  const outputFormat =
    catId === "coding-programming" || input.platform?.modality === "code"
      ? "Provide structured implementation code, brief architectural notes, edge-case handling, and verification commands/tests."
      : "Deliver a cleanly structured response using clear headings, concise bullet points, and concrete examples or acceptance criteria.";

  const assumptions =
    input.depth === "ultra"
      ? [
          "Identify missing user-specific parameters (such as [target constraints], [budget/timeline], or [environment]) and state sensible defaults before executing.",
          "Include a final self-check verification list confirming all constraints and edge cases are satisfied."
        ]
      : [];

  if (input.platform?.capabilities.supportsStructuredXmlTags) {
    const sections = [
      `<role>\n${role}\n</role>`,
      `<context>\nObjective: ${cleanedPrompt}\nTarget Audience: ${audience}\nStyle & Tone: ${toneLabel}\n</context>`,
      `<instructions>\n${requirements.map((r, idx) => `${idx + 1}. ${r}`).join("\n")}\n</instructions>`,
      `<constraints>\n${constraints.map((c) => `- ${c}`).join("\n")}\n</constraints>`,
      assumptions.length > 0
        ? `<edge_cases_and_assumptions>\n${assumptions.map((a) => `- ${a}`).join("\n")}\n</edge_cases_and_assumptions>`
        : null,
      `<output_format>\n${outputFormat}\n</output_format>`
    ].filter(Boolean);
    return sections.join("\n\n");
  }

  const mdSections = [
    `### Role\n${role}`,
    `### Objective & Context\n- **Goal:** ${cleanedPrompt}\n- **Target Audience:** ${audience}\n- **Tone & Style:** ${toneLabel}`,
    `### Requirements\n${requirements.map((r, idx) => `${idx + 1}. ${r}`).join("\n")}`,
    `### Constraints\n${constraints.map((c) => `- ${c}`).join("\n")}`,
    assumptions.length > 0
      ? `### Assumptions & Edge Cases\n${assumptions.map((a) => `- ${a}`).join("\n")}`
      : null,
    `### Expected Output\n${outputFormat}`
  ].filter(Boolean);

  return mdSections.join("\n\n");
}

function handleEnhanceGeneration(input: LLMGenerationInput): string {
  const parsed: ParsedEnhanceInput = {
    originalPrompt: extractQuotedBlock(input.userPrompt, "Original prompt") || input.userPrompt.trim(),
    additionalInstructions: extractQuotedBlock(input.userPrompt, "Additional user instructions"),
    ragSnippets: extractRagSnippets(input.userPrompt),
    platform: detectPlatform(input.systemPrompt ?? ""),
    category: detectCategory(input.systemPrompt ?? ""),
    ...detectStyle(input.systemPrompt ?? ""),
    depth: detectDepth(input.systemPrompt ?? ""),
    outputLanguage: detectOutputLanguage(input.systemPrompt ?? "")
  };

  const cleaned = cleanPromptInput(parsed.originalPrompt);
  const isVisual =
    parsed.platform?.modality === "image" || parsed.platform?.modality === "video";

  const enhancedPrompt = isVisual
    ? formatVisualOrVideoPrompt(parsed, cleaned)
    : buildStructuredTextPrompt(parsed, cleaned);

  const detectedTask = inferDetectedTask(cleaned, parsed.category);
  const improvements: string[] = [];
  if (isVisual) {
    improvements.push(`formatted visual/motion cues for ${parsed.platform?.name ?? "visual AI"}`);
  } else if (parsed.depth === "quick") {
    improvements.push("tightened phrasing and removed ambiguity while keeping it concise");
  } else {
    improvements.push("added role framing, audience context, concrete requirements, constraints, and expected output format");
  }
  if (parsed.platform?.capabilities.supportsStructuredXmlTags) {
    improvements.push("structured sections with Claude-native XML delimiters");
  }
  if (parsed.ragSnippets.length > 0) {
    improvements.push(`grounded with ${parsed.ragSnippets.length} reference snippet(s)`);
  }

  return JSON.stringify({
    detectedTask,
    enhancedPrompt,
    improvementSummary: `Rule-based enhancement (${parsed.depth}) ${improvements.join("; ")}.`
  });
}

function handleAlternativesGeneration(input: LLMGenerationInput): string {
  const originalPrompt =
    extractQuotedBlock(input.userPrompt, "Original Prompt") || input.userPrompt.trim();
  const additionalInstructions = extractQuotedBlock(input.userPrompt, "Additional Instructions");
  const ragSnippets = extractRagSnippets(input.userPrompt);
  const platform = detectPlatform(input.systemPrompt ?? "");
  const category = detectCategory(input.systemPrompt ?? "");
  const { style, customStyleInstruction } = detectStyle(input.systemPrompt ?? "");
  const cleaned = cleanPromptInput(originalPrompt);
  const isVisual = platform?.modality === "image" || platform?.modality === "video";

  const makeVariant = (depth: EnhancementDepth) => {
    const parsed: ParsedEnhanceInput = {
      originalPrompt,
      additionalInstructions,
      ragSnippets,
      platform,
      category,
      style,
      customStyleInstruction,
      depth,
      outputLanguage: "English"
    };
    return isVisual
      ? formatVisualOrVideoPrompt(parsed, cleaned)
      : buildStructuredTextPrompt(parsed, cleaned);
  };

  return JSON.stringify({
    simple: {
      description: "Concise, plain-language prompt preserving your core intent.",
      prompt: makeVariant("quick")
    },
    advanced: {
      description: "Balanced structure with context, requirements, constraints, and output format.",
      prompt: makeVariant("deep")
    },
    expert: {
      description: "Comprehensive specification with edge cases, assumptions, and platform-native syntax.",
      prompt: makeVariant("ultra")
    }
  });
}

function handleRefineGeneration(input: LLMGenerationInput): string {
  const currentPrompt = extractQuotedBlock(input.userPrompt, "Current Prompt");
  const instruction = extractQuotedBlock(input.userPrompt, "Refinement Instruction");
  const platform = detectPlatform(input.systemPrompt ?? "");
  const useXml = Boolean(platform?.capabilities.supportsStructuredXmlTags);
  const lowerInst = instruction.toLowerCase();

  let refinedPrompt = currentPrompt.trim();
  const appliedNotes: string[] = [];

  if (/\b(short|concise|brief|trim|simplify|compact)\b/.test(lowerInst)) {
    const lines = refinedPrompt
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^###\s*Assumptions/i.test(l));
    refinedPrompt = lines.slice(0, Math.max(2, Math.ceil(lines.length * 0.65))).join("\n");
    appliedNotes.push("condensed prompt lines for conciseness");
  }

  const additions: string[] = [];
  if (/\b(security|auth|safe|sanitize|owasp|privacy)\b/.test(lowerInst)) {
    additions.push("Enforce input validation, least-privilege access control, and avoid exposing secrets or sensitive PII.");
    appliedNotes.push("added security guardrails");
  }
  if (/\b(json|schema|table|markdown|bullet|yaml|csv)\b/.test(lowerInst)) {
    const fmt = instruction.match(/\b(json|schema|table|markdown|bullet|yaml|csv)\b/i)?.[1]?.toUpperCase() ?? "structured";
    additions.push(`Return output strictly formatted as ${fmt} with clearly labeled fields.`);
    appliedNotes.push(`specified ${fmt} output format`);
  }
  if (/\b(test|unit test|edge case|error|verification)\b/.test(lowerInst)) {
    additions.push("Cover boundary conditions, failure/error paths, and verifiable test cases.");
    appliedNotes.push("added edge-case and testing requirements");
  }
  if (/\b(example|few-shot|sample)\b/.test(lowerInst)) {
    additions.push("Include 1–2 concrete input/output examples illustrating the expected format.");
    appliedNotes.push("requested concrete examples");
  }

  if (additions.length === 0) {
    additions.push(instruction.replace(/[.!?]+$/, "") + ".");
    appliedNotes.push("incorporated the follow-up instruction directly");
  }

  if (platform?.capabilities.supportsParameterFlags) {
    const flagMatch = instruction.match(/--[a-z]+\s+[^\s,]+/gi);
    if (flagMatch) {
      refinedPrompt = `${refinedPrompt} ${flagMatch.join(" ")}`.trim();
    } else {
      refinedPrompt = `${refinedPrompt}, ${additions.join(" ")}`.trim();
    }
  } else if (useXml) {
    refinedPrompt = `${refinedPrompt}\n\n<refinement_requirements>\n${additions.map((a) => `- ${a}`).join("\n")}\n</refinement_requirements>`;
  } else {
    refinedPrompt = `${refinedPrompt}\n\n### Refined Requirements\n${additions.map((a) => `- ${a}`).join("\n")}`;
  }

  return JSON.stringify({
    refinedPrompt,
    improvementNotes: `Applied rule-based refinement: ${appliedNotes.join("; ")}.`
  });
}

function handleCompareGeneration(input: LLMGenerationInput): string {
  const blocks = Array.from(
    input.userPrompt.matchAll(/###\s+([^\n(]+)\s*\(Overall:\s*(\d+)\/100,\s*Words:\s*(\d+)[^)]*\)\n"""\n([\s\S]*?)\n"""/g)
  ).map((m) => ({
    label: m[1].trim(),
    score: Number(m[2]),
    words: Number(m[3]),
    prompt: m[4].trim()
  }));

  if (blocks.length < 2) {
    return JSON.stringify({
      keyDifferences: ["Prompts differ in structural explicitness and constraint coverage."],
      missingInformation: ["Specify explicit target audience and output validation criteria."],
      suggestedImprovements: ["Separate Role, Requirements, Constraints, and Expected Output into distinct sections."],
      reasoning: "Structured prompts with clear constraints and output definitions outperform ambiguous wording regardless of length.",
      combinedPrompt: input.userPrompt.slice(0, 1200)
    });
  }

  const sortedByScore = [...blocks].sort((a, b) => b.score - a.score);
  const top = sortedByScore[0];
  const keyDifferences: string[] = [];
  const missingInformation: string[] = [];
  const suggestedImprovements: string[] = [];

  for (const item of blocks) {
    const lower = item.prompt.toLowerCase();
    const hasConstraints = /\b(constraint|avoid|must not|never|limit|edge case)\b/.test(lower);
    const hasOutput = /\b(output|format|json|markdown|deliverable|table)\b/.test(lower);
    const hasAudience = /\b(audience|user|customer|reader|learner)\b/.test(lower);

    keyDifferences.push(
      `${item.label} (${item.words} words, score ${item.score}/100): ${
        hasConstraints ? "includes explicit constraints" : "lacks explicit guardrails"
      } and ${hasOutput ? "defines expected output format" : "leaves output format open"}.`
    );
    if (!hasConstraints) missingInformation.push(`${item.label} is missing boundary constraints or failure-mode rules.`);
    if (!hasAudience) missingInformation.push(`${item.label} does not explicitly identify the target audience.`);
  }

  suggestedImprovements.push(
    `Anchor the prompt around ${top.label}'s strongest framing while ensuring explicit constraints and output format are stated.`,
    "Add concrete edge cases and acceptance criteria without introducing redundant prose."
  );

  const combinedLines = Array.from(
    new Set(
      blocks
        .flatMap((b) => b.prompt.split(/\r?\n/))
        .map((l) => l.trim())
        .filter(Boolean)
    )
  );

  return JSON.stringify({
    keyDifferences: keyDifferences.slice(0, 8),
    missingInformation: missingInformation.slice(0, 8),
    suggestedImprovements,
    reasoning: `${top.label} achieved the highest rubric score (${top.score}/100) by providing clearer structure and actionable constraints rather than relying on length alone.`,
    combinedPrompt: combinedLines.join("\n")
  });
}

const LOCALIZED_HEADINGS: Record<string, Record<string, string>> = {
  telugu: { Role: "పాత్ర", Objective: "లక్ష్యం", Context: "సందర్భం", Requirements: "అవసరాలు", Constraints: "పరిమితులు", "Expected Output": "ఆశించిన ఫలితం" },
  hindi: { Role: "भूमिका", Objective: "उद्देश्य", Context: "संदर्भ", Requirements: "आवश्यकताएँ", Constraints: "सीमाएँ", "Expected Output": "अपेक्षित आउटपुट" },
  tamil: { Role: "பங்கு", Objective: "நோக்கம்", Context: "சூழல்", Requirements: "தேவைகள்", Constraints: "கட்டுப்பாடுகள்", "Expected Output": "எதிர்பார்க்கப்படும் வெளியீடு" },
  kannada: { Role: "ಪಾತ್ರ", Objective: "ಉದ್ದೇಶ", Context: "ಸಂದರ್ಭ", Requirements: "ಅಗತ್ಯಗಳು", Constraints: "ನಿರ್ಬಂಧಗಳು", "Expected Output": "ನಿರೀಕ್ಷಿತ ಫಲಿತಾಂಶ" },
  malayalam: { Role: "പങ്ക്", Objective: "ലക്ഷ്യം", Context: "സന്ദർഭം", Requirements: "ആവശ്യകതകൾ", Constraints: "പരിധികൾ", "Expected Output": "പ്രതീക്ഷിക്കുന്ന ഫലം" }
};

function handleTranslateGeneration(input: LLMGenerationInput): string {
  const targetLang = input.systemPrompt?.match(/Target Language:\s*([^\n.]+)/i)?.[1]?.trim() || "English";
  const lowerLang = targetLang.toLowerCase();
  let translated = input.userPrompt;

  const headingMap = Object.entries(LOCALIZED_HEADINGS).find(([k]) => lowerLang.includes(k))?.[1];
  if (headingMap) {
    for (const [en, loc] of Object.entries(headingMap)) {
      translated = translated.replace(new RegExp(`(###\\s*)${en}\\b`, "gi"), `$1${loc}`);
    }
  }

  if (lowerLang !== "english" && !translated.toLowerCase().includes(lowerLang)) {
    translated = `[Output Language: ${targetLang}]\n\n${translated}`;
  }

  return JSON.stringify({
    detectedLanguage: "English",
    translatedPrompt: translated
  });
}

export class RuleBasedProvider implements LLMService {
  readonly providerId: AIProviderId = "rule-based";

  constructor(private readonly modelName = "rule-based-v2") {}

  async generate(input: LLMGenerationInput): Promise<LLMGenerationOutput> {
    const sys = input.systemPrompt ?? "";
    let text: string;

    if (sys.includes("alternative versions")) {
      text = handleAlternativesGeneration(input);
    } else if (sys.includes("refinement") || sys.includes("refining an existing prompt")) {
      text = handleRefineGeneration(input);
    } else if (sys.includes("prompt comparison")) {
      text = handleCompareGeneration(input);
    } else if (sys.includes("prompt translation")) {
      text = handleTranslateGeneration(input);
    } else {
      text = handleEnhanceGeneration(input);
    }

    const approxPromptTokens = Math.ceil((sys.length + input.userPrompt.length) / 4);
    const approxCompletionTokens = Math.ceil(text.length / 4);

    return {
      text,
      model: input.model || this.modelName,
      provider: "rule-based",
      usage: {
        promptTokens: approxPromptTokens,
        completionTokens: approxCompletionTokens,
        totalTokens: approxPromptTokens + approxCompletionTokens
      }
    };
  }
}

function inspectBase64ImageDimensions(mimeType: string, base64Data: string): string {
  try {
    const buf = Buffer.from(base64Data.slice(0, 128), "base64");
    if (mimeType === "image/png" && buf.length >= 24 && buf.toString("ascii", 1, 4) === "PNG") {
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      return `${width}x${height} PNG`;
    }
    if (mimeType === "image/gif" && buf.length >= 10 && buf.toString("ascii", 0, 3) === "GIF") {
      const width = buf.readUInt16LE(6);
      const height = buf.readUInt16LE(8);
      return `${width}x${height} GIF`;
    }
  } catch {
    // Ignore malformed header bytes and fall back to MIME label
  }
  return mimeType.replace("image/", "").toUpperCase();
}

export class RuleBasedVisionProvider implements VisionService {
  readonly providerId: AIProviderId = "rule-based";
  readonly model = "rule-based-vision-v1";

  async analyzeImage(input: VisionAnalysisInput): Promise<{ description: string }> {
    const match = input.imageBase64OrUrl.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = match?.[1] ?? "image/png";
    const base64Data = match?.[2] ?? "";
    const techSummary = inspectBase64ImageDimensions(mimeType, base64Data);
    const instruction = input.instruction ?? "";
    const platform = detectPlatform(instruction) ?? getPlatformById("midjourney");
    const styleInfo = detectStyle(instruction);
    const styleName = getStyleById(styleInfo.style)?.name ?? "Detailed";

    const isMidjourney = platform?.capabilities.supportsParameterFlags;
    const isVideo = platform?.capabilities.supportsTemporalMotionCues;

    const mainPrompt = isMidjourney
      ? `[Primary Subject from ${techSummary} image], balanced foreground composition, natural directional lighting, cohesive color palette, ${styleName.toLowerCase()} visual style --ar 16:9 --stylize 250 --no watermark, blurry`
      : isVideo
        ? `Medium shot focusing on [Primary Subject from ${techSummary} image], smooth slow camera push-in, soft natural directional lighting, ${styleName.toLowerCase()} atmosphere, steady motion continuity.`
        : `A ${styleName.toLowerCase()} visual composition depicting [Primary Subject from ${techSummary} image], framed cleanly against a complementary background with soft directional lighting and balanced color harmony.`;

    return {
      description: JSON.stringify({
        mainPrompt,
        detailedDescription: `Offline rule-based visual prompt template generated from ${techSummary} upload (${platform?.name ?? "Visual AI"}, ${styleName} style). Replace bracketed subject placeholders with specific scene elements before generating.`,
        subjectAndEnvironment: "[Primary subject and surrounding environment from uploaded image]",
        compositionAndPerspective: "Balanced foreground-to-background framing with clear focal hierarchy",
        lightingAndColor: "Natural directional lighting with cohesive tonal contrast",
        styleAndAtmosphere: `${styleName} visual direction`,
        visibleText: "None detected offline (add exact quoted text if present)",
        technicalDetails: `${techSummary} source asset (~${Math.max(1, Math.round((base64Data.length * 3) / 4 / 1024))} KB)`
      })
    };
  }
}
