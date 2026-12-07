export type PlanId = "free" | "pro" | "premium";
export type BillingFrequency = "monthly" | "yearly";
export type UsageCategory =
  | "prompt"
  | "alternatives"
  | "refinement"
  | "comparison"
  | "image"
  | "voice"
  | "rag";

export interface PlanEntitlements {
  coreEnhancement: boolean;
  qualityScoring: boolean;
  alternatives: boolean;
  interactiveRefinement: boolean;
  promptComparison: boolean;
  customBuilder: boolean;
  imageToPrompt: boolean;
  voiceToPrompt: boolean;
  ultraDepth: boolean;
  customStyle: boolean;
  ragEnhanced: boolean;
  advancedAnalytics: boolean;
}

export interface PlanAllowances {
  prompt: number;
  alternatives: number;
  refinement: number;
  comparison: number;
  image: number;
  voice: number;
  rag: number;
}

export interface CentralizedPlanConfig {
  id: PlanId;
  name: string;
  description: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  yearlyBillingEnabled: boolean;
  allowances: PlanAllowances;
  entitlements: PlanEntitlements;
  features: string[];
}

export const CENTRALIZED_PLANS: readonly CentralizedPlanConfig[] = [
  {
    id: "free",
    name: "Free",
    description: "Core prompt enhancement and quality scoring for individuals.",
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    yearlyBillingEnabled: true,
    allowances: {
      prompt: 30,
      alternatives: 10,
      refinement: 15,
      comparison: 10,
      image: 3,
      voice: 3,
      rag: 5
    },
    entitlements: {
      coreEnhancement: true,
      qualityScoring: true,
      alternatives: true,
      interactiveRefinement: true,
      promptComparison: true,
      customBuilder: true,
      imageToPrompt: true,
      voiceToPrompt: true,
      ultraDepth: false,
      customStyle: false,
      ragEnhanced: true,
      advancedAnalytics: false
    },
    features: [
      "30 prompt enhancements / month",
      "3 Image-to-Prompt & 3 Voice-to-Prompt / month",
      "8-dimension Prompt Quality Score",
      "Public Prompt Library access"
    ]
  },
  {
    id: "pro",
    name: "Pro",
    description: "Full AI Prompt Studio with higher quotas, image/voice tools, and RAG support.",
    monthlyPriceInr: 999,
    yearlyPriceInr: 9990,
    monthlyPriceUsd: 15,
    yearlyPriceUsd: 150,
    yearlyBillingEnabled: true,
    allowances: {
      prompt: 500,
      alternatives: 200,
      refinement: 300,
      comparison: 150,
      image: 60,
      voice: 60,
      rag: 150
    },
    entitlements: {
      coreEnhancement: true,
      qualityScoring: true,
      alternatives: true,
      interactiveRefinement: true,
      promptComparison: true,
      customBuilder: true,
      imageToPrompt: true,
      voiceToPrompt: true,
      ultraDepth: true,
      customStyle: true,
      ragEnhanced: true,
      advancedAnalytics: true
    },
    features: [
      "500 prompt enhancements / month",
      "60 Image-to-Prompt & 60 Voice-to-Prompt / month",
      "All 4 depths (including Ultra) & 15 styles",
      "150 RAG-enhanced prompts / month",
      "Full history, folders & tags"
    ]
  },
  {
    id: "premium",
    name: "Premium",
    description: "High-capacity workflows, priority RAG retrieval, and advanced analytics.",
    monthlyPriceInr: 2499,
    yearlyPriceInr: 24990,
    monthlyPriceUsd: 39,
    yearlyPriceUsd: 390,
    yearlyBillingEnabled: true,
    allowances: {
      prompt: 5000,
      alternatives: 2000,
      refinement: 3000,
      comparison: 1500,
      image: 500,
      voice: 500,
      rag: 2000
    },
    entitlements: {
      coreEnhancement: true,
      qualityScoring: true,
      alternatives: true,
      interactiveRefinement: true,
      promptComparison: true,
      customBuilder: true,
      imageToPrompt: true,
      voiceToPrompt: true,
      ultraDepth: true,
      customStyle: true,
      ragEnhanced: true,
      advancedAnalytics: true
    },
    features: [
      "5,000 prompt enhancements / month",
      "500 Image-to-Prompt & 500 Voice-to-Prompt / month",
      "2,000 RAG-enhanced prompts / month",
      "Advanced usage analytics",
      "Priority processing support"
    ]
  }
] as const;

export function getCentralizedPlan(id: string): CentralizedPlanConfig {
  return CENTRALIZED_PLANS.find((p) => p.id === id) ?? CENTRALIZED_PLANS[0];
}

export function getPlanAmount(
  plan: CentralizedPlanConfig,
  currency: "INR" | "USD",
  frequency: BillingFrequency
): number {
  if (currency === "INR") {
    return frequency === "yearly" ? plan.yearlyPriceInr : plan.monthlyPriceInr;
  }
  return frequency === "yearly" ? plan.yearlyPriceUsd : plan.monthlyPriceUsd;
}
