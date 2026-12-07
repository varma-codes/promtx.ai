export type ModuleStatus = "implemented" | "planned";

export interface PlatformModule {
  id: string;
  order: number;
  name: string;
  description: string;
  status: ModuleStatus;
  route?: string;
}

export const PLATFORM_MODULES: readonly PlatformModule[] = [
  {
    id: "core-prompt-enhancement",
    order: 1,
    name: "Core AI Prompt Enhancement",
    description: "Convert ordinary prompts into structured, platform-optimized prompts.",
    status: "implemented",
    route: "/enhance"
  },
  {
    id: "prompt-quality-scoring",
    order: 2,
    name: "Prompt Quality Scoring",
    description: "Evaluate clarity, context, specificity, structure, completeness, constraints, output, and platform fit.",
    status: "implemented",
    route: "/enhance"
  },
  {
    id: "three-alternative-prompts",
    order: 3,
    name: "Three Alternative Prompts",
    description: "Generate Simple, Advanced, and Expert strategic variations for every enhanced prompt.",
    status: "implemented",
    route: "/enhance"
  },
  {
    id: "before-after-comparison",
    order: 4,
    name: "Before-and-After Comparison",
    description: "Side-by-side breakdown showing real structural improvements made to the prompt.",
    status: "implemented",
    route: "/enhance"
  },
  {
    id: "interactive-refinement",
    order: 5,
    name: "Interactive Refinement",
    description: "Iteratively tune tone, constraints, depth, and target format with immutable version history.",
    status: "implemented",
    route: "/enhance"
  },
  {
    id: "prompt-library-templates",
    order: 6,
    name: "Prompt Library & Templates",
    description: "Category-specific reusable templates, search/filters, and personal template management.",
    status: "implemented",
    route: "/library"
  },
  {
    id: "image-to-prompt",
    order: 7,
    name: "Image-to-Prompt",
    description: "Reverse-engineer visual references into structured image-generation prompts.",
    status: "implemented",
    route: "/image-to-prompt"
  },
  {
    id: "voice-to-prompt",
    order: 8,
    name: "Voice-to-Prompt",
    description: "Transcribe spoken ideas and transform them into clean, structured prompts.",
    status: "implemented",
    route: "/voice-to-prompt"
  },
  {
    id: "prompt-comparison",
    order: 9,
    name: "Prompt Comparison",
    description: "Compare multiple prompts across platforms, styles, and quality dimensions.",
    status: "implemented",
    route: "/compare"
  },
  {
    id: "user-dashboard",
    order: 10,
    name: "User Dashboard",
    description: "Personal workspace for prompt history, favorites, collections, and usage.",
    status: "implemented",
    route: "/dashboard"
  },
  {
    id: "admin-dashboard",
    order: 11,
    name: "Admin Dashboard",
    description: "Platform administration, template curation, RAG knowledge management, and analytics.",
    status: "implemented",
    route: "/admin"
  },
  {
    id: "subscription-management",
    order: 12,
    name: "Subscription Management",
    description: "Billing tiers, usage quotas, and Razorpay / Stripe checkout integration.",
    status: "implemented",
    route: "/pricing"
  },
  {
    id: "advanced-rag-engine",
    order: 13,
    name: "Advanced RAG Knowledge Engine",
    description: "Shared pgvector knowledge base for platform best practices and domain grounding.",
    status: "implemented",
    route: "/admin"
  }
] as const;
