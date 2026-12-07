import type { RAGKnowledgeCategory } from "@/types";

export const DEFAULT_RAG_CATEGORIES: readonly RAGKnowledgeCategory[] = [
  { id: "general-ai-prompting", name: "General AI Prompting", description: "Core prompting patterns and best practices.", isSystem: true },
  { id: "chatgpt", name: "ChatGPT", description: "OpenAI ChatGPT prompting guidance.", isSystem: true },
  { id: "google-gemini", name: "Google Gemini", description: "Google Gemini prompting and multimodal guidance.", isSystem: true },
  { id: "claude", name: "Claude", description: "Anthropic Claude XML and long-context guidance.", isSystem: true },
  { id: "google-antigravity", name: "Google Antigravity", description: "Agentic engineering workflows.", isSystem: true },
  { id: "github-copilot", name: "GitHub Copilot", description: "IDE coding assistance patterns.", isSystem: true },
  { id: "cursor", name: "Cursor", description: "Multi-file editing and codebase context.", isSystem: true },
  { id: "midjourney", name: "Midjourney", description: "Midjourney visual descriptors and flags.", isSystem: true },
  { id: "dalle", name: "DALL·E", description: "DALL·E natural-language image prompts.", isSystem: true },
  { id: "image-generation", name: "Image Generation", description: "General visual composition and lighting.", isSystem: true },
  { id: "video-generation", name: "Video Generation", description: "Temporal motion and camera direction.", isSystem: true },
  { id: "programming-coding", name: "Programming and Coding", description: "Software architecture, testing, and debugging.", isSystem: true },
  { id: "education", name: "Education", description: "Pedagogy, study guides, and tutoring.", isSystem: true },
  { id: "research", name: "Research", description: "Academic synthesis and methodology.", isSystem: true },
  { id: "business", name: "Business", description: "Strategy, product specs, and operations.", isSystem: true },
  { id: "marketing", name: "Marketing", description: "Positioning, campaigns, and conversion.", isSystem: true },
  { id: "seo", name: "SEO", description: "Search intent and semantic structure.", isSystem: true },
  { id: "content-creation", name: "Content Creation", description: "Scripts, newsletters, and storytelling.", isSystem: true },
  { id: "productivity", name: "Productivity", description: "Workflows, planning, and SOPs.", isSystem: true },
  { id: "custom-knowledge", name: "Custom Knowledge", description: "Administrator-curated domain knowledge.", isSystem: true }
] as const;
