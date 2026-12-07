import type { CategoryConfig, UserCategoryId } from "@/types";

export const USER_CATEGORIES: readonly CategoryConfig[] = [
  {
    id: "students-education",
    name: "Students & Education",
    shortName: "Education",
    description: "Study guides, concept explanations, exam prep, research outlines, and tutoring.",
    primaryUseCases: ["Concept breakdowns", "Exam revision", "Essay structuring", "Study plans"],
    recommendedPlatforms: ["chatgpt", "gemini", "claude", "universal"],
    structureSections: [
      "Subject",
      "Topic",
      "Learning Level",
      "Explanation Requirements",
      "Examples",
      "Expected Learning Outcome"
    ],
    enhancementGuidance: [
      "Specify academic level, prerequisite knowledge, and preferred explanation style.",
      "Include concrete examples, practice checks, or step-by-step reasoning where helpful."
    ],
    templateCollectionKey: "education_templates",
    toolSuiteKey: "education_tools",
    enabled: true
  },
  {
    id: "coding-programming",
    name: "Coding & Programming",
    shortName: "Coding",
    description: "System architecture, feature implementation, debugging, refactoring, and testing.",
    primaryUseCases: ["Architecture specs", "Code refactoring", "Debugging", "Automated tests"],
    recommendedPlatforms: ["cursor", "github-copilot", "antigravity", "claude", "chatgpt"],
    structureSections: [
      "Programming Language & Stack",
      "Project Requirements",
      "Technical Context",
      "Constraints & Edge Cases",
      "Expected Implementation",
      "Testing Requirements"
    ],
    enhancementGuidance: [
      "Clarify language, framework versions, architecture boundaries, and error handling.",
      "Specify verification criteria, edge cases, and automated test expectations."
    ],
    templateCollectionKey: "coding_templates",
    toolSuiteKey: "coding_tools",
    enabled: true
  },
  {
    id: "business",
    name: "Business",
    shortName: "Business",
    description: "Business plans, website & product specs, SOPs, pitch decks, and operational strategy.",
    primaryUseCases: ["Website & product specs", "Go-to-market plans", "SOPs", "Investor briefs"],
    recommendedPlatforms: ["chatgpt", "claude", "gemini", "universal"],
    structureSections: [
      "Business Objective",
      "Target Audience",
      "Core Requirements",
      "Constraints & Compliance",
      "Expected Deliverables"
    ],
    enhancementGuidance: [
      "Ground the prompt in measurable business outcomes, target customer segments, and operational constraints.",
      "Define clear deliverables, success metrics, and execution scope."
    ],
    templateCollectionKey: "business_templates",
    toolSuiteKey: "business_tools",
    enabled: true
  },
  {
    id: "marketing",
    name: "Marketing",
    shortName: "Marketing",
    description: "Campaign strategy, ad copy, SEO briefs, funnel messaging, and audience positioning.",
    primaryUseCases: ["Campaign briefs", "Landing page copy", "SEO content outlines", "Email sequences"],
    recommendedPlatforms: ["chatgpt", "claude", "gemini", "dalle-image"],
    structureSections: [
      "Campaign Goal",
      "Target Audience & Persona",
      "Value Proposition",
      "Channel & Tone",
      "Constraints & CTA",
      "Expected Output"
    ],
    enhancementGuidance: [
      "Define funnel stage, target buyer pain points, brand voice, and call-to-action.",
      "Include channel-specific formatting and measurable conversion goals."
    ],
    templateCollectionKey: "marketing_templates",
    toolSuiteKey: "marketing_tools",
    enabled: true
  },
  {
    id: "content-creation",
    name: "Content Creation",
    shortName: "Content",
    description: "Video scripts, thumbnails, newsletter drafts, social series, and editorial calendars.",
    primaryUseCases: ["Video scripts", "Social hooks", "Newsletter outlines", "Content series"],
    recommendedPlatforms: ["chatgpt", "claude", "ai-video", "midjourney"],
    structureSections: [
      "Content Format & Platform",
      "Topic & Angle",
      "Target Audience",
      "Hook & Pacing",
      "Deliverables"
    ],
    enhancementGuidance: [
      "Specify platform format, target retention/engagement hook, length, and creator voice.",
      "Outline clear structural beats from opening hook to closing call-to-action."
    ],
    templateCollectionKey: "content_templates",
    toolSuiteKey: "content_tools",
    enabled: true
  },
  {
    id: "research",
    name: "Research",
    shortName: "Research",
    description: "Literature synthesis, methodology critique, hypothesis framing, and data analysis.",
    primaryUseCases: ["Literature reviews", "Methodology design", "Data analysis prompts", "Paper summaries"],
    recommendedPlatforms: ["claude", "gemini", "chatgpt", "universal"],
    structureSections: [
      "Research Question",
      "Scope & Sources",
      "Methodology & Criteria",
      "Evidence & Citation Rules",
      "Expected Synthesis"
    ],
    enhancementGuidance: [
      "Require explicit distinction between verified evidence and open hypotheses.",
      "Specify analytical framework, inclusion/exclusion criteria, and structured citation format."
    ],
    templateCollectionKey: "research_templates",
    toolSuiteKey: "research_tools",
    enabled: true
  },
  {
    id: "storytelling",
    name: "Storytelling",
    shortName: "Storytelling",
    description: "Narrative arcs, character development, world-building, dialogue, and scripts.",
    primaryUseCases: ["Plot outlines", "Character profiles", "Scene writing", "World-building"],
    recommendedPlatforms: ["claude", "chatgpt", "gemini", "universal"],
    structureSections: [
      "Premise & Genre",
      "Characters & Stakes",
      "Setting & Tone",
      "Narrative Arc / Beats",
      "Output Format"
    ],
    enhancementGuidance: [
      "Establish point of view, emotional stakes, pacing, sensory details, and genre conventions.",
      "Avoid generic tropes unless explicitly requested."
    ],
    templateCollectionKey: "storytelling_templates",
    toolSuiteKey: "storytelling_tools",
    enabled: true
  },
  {
    id: "image-generation",
    name: "Image Generation",
    shortName: "Images",
    description: "Visual composition, lighting, art direction, lens/medium, and image AI prompts.",
    primaryUseCases: ["Product visuals", "Concept art", "Editorial photography", "Brand illustrations"],
    recommendedPlatforms: ["midjourney", "dalle-image", "universal"],
    structureSections: [
      "Primary Subject",
      "Environment & Composition",
      "Lighting & Color Palette",
      "Art Direction / Medium",
      "Framing & Parameters"
    ],
    enhancementGuidance: [
      "Focus on concrete visual descriptors: subject, pose, setting, lighting, camera angle, and style.",
      "Use parameter flags only for platforms that support them (such as Midjourney)."
    ],
    templateCollectionKey: "image_templates",
    toolSuiteKey: "image_tools",
    enabled: true
  },
  {
    id: "video-generation",
    name: "Video Generation",
    shortName: "Video",
    description: "Scene-by-scene motion prompts, camera movement, pacing, and AI video direction.",
    primaryUseCases: ["Product promos", "Cinematic shots", "Explainer clips", "Motion storyboards"],
    recommendedPlatforms: ["ai-video", "universal"],
    structureSections: [
      "Shot & Framing",
      "Subject & Temporal Action",
      "Camera Movement",
      "Lighting & Atmosphere",
      "Pacing & Audio Mood"
    ],
    enhancementGuidance: [
      "Describe continuous motion over time, camera trajectory, and visual continuity.",
      "Keep each shot beat coherent and specify lighting, mood, and audio ambience."
    ],
    templateCollectionKey: "video_templates",
    toolSuiteKey: "video_tools",
    enabled: true
  },
  {
    id: "general-professional",
    name: "General & Professional Use",
    shortName: "Professional",
    description: "Everyday productivity, executive communication, proposals, planning, and workflows.",
    primaryUseCases: ["Executive memos", "Proposals", "Personal planning", "Decision analysis"],
    recommendedPlatforms: ["chatgpt", "claude", "gemini", "universal"],
    structureSections: [
      "Role & Context",
      "Objective",
      "Audience",
      "Key Requirements & Constraints",
      "Expected Output"
    ],
    enhancementGuidance: [
      "Clarify intended audience, decision context, tone, and actionable output format.",
      "Keep instructions practical, unambiguous, and free of filler."
    ],
    templateCollectionKey: "professional_templates",
    toolSuiteKey: "professional_tools",
    enabled: true
  }
] as const;

export function getCategoryById(id: UserCategoryId): CategoryConfig | undefined {
  return USER_CATEGORIES.find((category) => category.id === id);
}
