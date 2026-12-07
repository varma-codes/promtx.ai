import type { PlatformId } from "@/types";

export interface PromptTemplateItem {
  id: string;
  title: string;
  description: string;
  category: string;
  platformId: PlatformId;
  promptContent: string;
  requiredFields: string[];
  optionalFields: string[];
  tags: string[];
  isPublic: boolean;
  isFeatured: boolean;
  isVerifiedPlatform: boolean;
  usageCount: number;
  authorName: string;
  createdAt: string;
}

export const TEMPLATE_CATEGORIES = [
  "Education",
  "Programming and Coding",
  "Business",
  "Marketing",
  "Research",
  "Content Creation",
  "Image Generation",
  "Video Generation",
  "SEO",
  "Productivity",
  "Professional Communication",
  "General AI Assistance"
] as const;

export const SEED_TEMPLATES: readonly PromptTemplateItem[] = [
  {
    id: "tpl-edu-concept",
    title: "Concept Deep-Dive Tutor",
    description: "Break down complex topics with analogies, examples, and a quick self-quiz.",
    category: "Education",
    platformId: "chatgpt",
    promptContent:
      "Act as an expert tutor. Explain {{topic}} for a {{level}} student. Include a real-world analogy, 2 worked examples, common misconceptions, and 3 practice questions.",
    requiredFields: ["topic", "level"],
    optionalFields: ["exam_focus"],
    tags: ["study", "tutoring", "examples"],
    isPublic: true,
    isFeatured: true,
    isVerifiedPlatform: true,
    usageCount: 340,
    authorName: "PromptX Verified",
    createdAt: "2026-11-01T00:00:00Z"
  },
  {
    id: "tpl-code-review",
    title: "Full-Stack Architecture & Code Spec",
    description: "Generate a clean implementation plan with edge cases and test coverage.",
    category: "Programming and Coding",
    platformId: "cursor",
    promptContent:
      "Implement {{feature}} in {{stack}}. Define file boundaries, TypeScript interfaces, input validation, error handling, and unit tests for edge cases.",
    requiredFields: ["feature", "stack"],
    optionalFields: ["constraints"],
    tags: ["typescript", "architecture", "testing"],
    isPublic: true,
    isFeatured: true,
    isVerifiedPlatform: true,
    usageCount: 510,
    authorName: "PromptX Verified",
    createdAt: "2026-11-02T00:00:00Z"
  },
  {
    id: "tpl-biz-website",
    title: "Business Website Product Spec",
    description: "Convert a simple website idea into a complete product & UX specification.",
    category: "Business",
    platformId: "claude",
    promptContent:
      "<role>Senior Product Architect</role>\n<objective>Design a website for {{business_name}} serving {{target_audience}}.</objective>\n<constraints>Mobile-first, WCAG AA accessible, clear conversion CTA.</constraints>",
    requiredFields: ["business_name", "target_audience"],
    optionalFields: ["brand_tone"],
    tags: ["website", "business", "spec"],
    isPublic: true,
    isFeatured: true,
    isVerifiedPlatform: true,
    usageCount: 420,
    authorName: "PromptX Verified",
    createdAt: "2026-11-03T00:00:00Z"
  },
  {
    id: "tpl-mkt-launch",
    title: "Multi-Channel Campaign Brief",
    description: "Create positioning, messaging pillars, and ad hooks for a product launch.",
    category: "Marketing",
    platformId: "chatgpt",
    promptContent:
      "Create a launch campaign for {{product}} targeting {{audience}}. Include value proposition, 3 ad hooks, email sequence outline, and KPIs.",
    requiredFields: ["product", "audience"],
    optionalFields: ["budget"],
    tags: ["marketing", "launch", "copy"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 280,
    authorName: "PromptX Verified",
    createdAt: "2026-11-04T00:00:00Z"
  },
  {
    id: "tpl-res-lit",
    title: "Structured Literature Synthesis",
    description: "Synthesize findings, methodology gaps, and open questions rigorously.",
    category: "Research",
    platformId: "gemini",
    promptContent:
      "Analyze {{research_topic}} across {{scope}}. Summarize key consensus, methodological limitations, conflicting evidence, and next research questions.",
    requiredFields: ["research_topic", "scope"],
    optionalFields: ["citation_style"],
    tags: ["research", "synthesis", "academic"],
    isPublic: true,
    isFeatured: true,
    isVerifiedPlatform: true,
    usageCount: 195,
    authorName: "PromptX Verified",
    createdAt: "2026-11-05T00:00:00Z"
  },
  {
    id: "tpl-cnt-script",
    title: "High-Retention Video Script",
    description: "Structure a 60-second or long-form creator script with hook and CTA.",
    category: "Content Creation",
    platformId: "chatgpt",
    promptContent:
      "Write a {{duration}} script on {{topic}} for {{platform}}. Start with a 5-second pattern-interrupt hook, 3 actionable points, and a clear CTA.",
    requiredFields: ["duration", "topic", "platform"],
    optionalFields: ["tone"],
    tags: ["youtube", "script", "creator"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 260,
    authorName: "PromptX Verified",
    createdAt: "2026-11-06T00:00:00Z"
  },
  {
    id: "tpl-img-mj",
    title: "Editorial Product Photography (Midjourney)",
    description: "Photorealistic studio lighting and camera framing for Midjourney.",
    category: "Image Generation",
    platformId: "midjourney",
    promptContent:
      "{{subject}} on a minimalist slate surface, soft rim lighting, 85mm macro lens, shallow depth of field, editorial commercial photography --ar 4:5 --stylize 200",
    requiredFields: ["subject"],
    optionalFields: ["color_palette"],
    tags: ["midjourney", "product", "photography"],
    isPublic: true,
    isFeatured: true,
    isVerifiedPlatform: true,
    usageCount: 390,
    authorName: "PromptX Verified",
    createdAt: "2026-11-07T00:00:00Z"
  },
  {
    id: "tpl-vid-veo",
    title: "Cinematic Motion Shot (Video AI)",
    description: "Temporal action, camera movement, and atmospheric lighting direction.",
    category: "Video Generation",
    platformId: "ai-video",
    promptContent:
      "Slow dolly-in shot of {{subject}} in {{setting}} during golden hour. Smooth camera motion, natural ambient reflections, cinematic 24fps pacing.",
    requiredFields: ["subject", "setting"],
    optionalFields: ["audio_mood"],
    tags: ["video", "camera", "cinematic"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 175,
    authorName: "PromptX Verified",
    createdAt: "2026-11-08T00:00:00Z"
  },
  {
    id: "tpl-seo-brief",
    title: "Search-Intent SEO Content Brief",
    description: "Generate H1/H2 outline, semantic keywords, and FAQ schema topics.",
    category: "SEO",
    platformId: "chatgpt",
    promptContent:
      "Build an SEO content brief for primary keyword '{{keyword}}' targeting {{intent}} search intent. Include H1/H2 hierarchy, internal link ideas, and FAQ questions.",
    requiredFields: ["keyword", "intent"],
    optionalFields: ["competitor_angle"],
    tags: ["seo", "keywords", "outline"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 230,
    authorName: "PromptX Verified",
    createdAt: "2026-11-09T00:00:00Z"
  },
  {
    id: "tpl-prod-sop",
    title: "Weekly Sprint & Priority Matrix",
    description: "Turn messy tasks into a prioritized, time-blocked execution plan.",
    category: "Productivity",
    platformId: "universal",
    promptContent:
      "Organize these tasks into an Eisenhower priority matrix with time blocks and risk mitigation: {{tasks}}.",
    requiredFields: ["tasks"],
    optionalFields: ["hours_available"],
    tags: ["productivity", "planning", "workflow"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 210,
    authorName: "PromptX Verified",
    createdAt: "2026-11-10T00:00:00Z"
  },
  {
    id: "tpl-comm-exec",
    title: "Executive Stakeholder Update",
    description: "Concise status memo covering progress, risks, decisions needed, and next steps.",
    category: "Professional Communication",
    platformId: "claude",
    promptContent:
      "Draft an executive update on {{project}} for {{stakeholders}}. Structure into: Status Summary, Key Milestones, Blockers & Mitigations, and Decisions Needed.",
    requiredFields: ["project", "stakeholders"],
    optionalFields: ["deadline"],
    tags: ["executive", "memo", "communication"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 245,
    authorName: "PromptX Verified",
    createdAt: "2026-11-11T00:00:00Z"
  },
  {
    id: "tpl-gen-decision",
    title: "Structured Decision Comparison",
    description: "Compare options objectively with weighted criteria and trade-offs.",
    category: "General AI Assistance",
    platformId: "universal",
    promptContent:
      "Compare {{options}} for {{goal}} across cost, effort, risk, and long-term value. Present a Markdown table and clear recommendation.",
    requiredFields: ["options", "goal"],
    optionalFields: ["constraints"],
    tags: ["decision", "comparison", "general"],
    isPublic: true,
    isFeatured: false,
    isVerifiedPlatform: true,
    usageCount: 310,
    authorName: "PromptX Verified",
    createdAt: "2026-11-12T00:00:00Z"
  }
] as const;
