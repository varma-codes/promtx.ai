import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Database,
  Folder,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Mic,
  Scale,
  Sparkles,
  Wand2,
  Wrench
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MotionSection } from "@/components/ui/motion-section";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { CENTRALIZED_PLANS } from "@/config/plans";
import { HeroCanvasPlaceholder } from "@/components/three/hero-canvas-placeholder";

const LANDING_FEATURES = [
  { title: "AI Prompt Enhancement", desc: "Turn rough ideas into structured, goal-oriented prompts.", href: "/enhance", icon: Sparkles },
  { title: "AI Prompt Quality Score", desc: "Explainable 0–100 scoring across 8 structural dimensions.", href: "/enhance", icon: BarChart3 },
  { title: "Three Alternative Prompts", desc: "Simple, Advanced, and Expert prompt variations on demand.", href: "/enhance", icon: Layers },
  { title: "Before & After Comparison", desc: "Side-by-side breakdown of real structural improvements.", href: "/enhance", icon: Scale },
  { title: "AI Interactive Refinement", desc: "Tune prompts via natural language with immutable version history.", href: "/enhance", icon: Wand2 },
  { title: "Image-to-Prompt", desc: "Analyze uploaded images to generate visual AI prompts.", href: "/image-to-prompt", icon: ImageIcon },
  { title: "Voice-to-Prompt", desc: "Capture speech in 6 languages and transform it into prompts.", href: "/voice-to-prompt", icon: Mic },
  { title: "Custom Prompt Builder", desc: "Assemble modular prompt sections with live preview.", href: "/builder", icon: Wrench },
  { title: "Prompt Library & Templates", desc: "Searchable 12-category templates ready for instant reuse.", href: "/library", icon: BookOpen },
  { title: "Prompt History", desc: "Search, filter, reuse, and export past prompts.", href: "/history", icon: History },
  { title: "Prompt Organization", desc: "Organize prompts with folders, tags, and favorites.", href: "/organize", icon: Folder },
  { title: "Multi-language Support", desc: "English, Telugu, Hindi, Tamil, Kannada, and Malayalam.", href: "/settings/language", icon: Globe },
  { title: "Prompt Comparison", desc: "Compare 2–5 prompts side-by-side and synthesize the best.", href: "/compare", icon: Scale },
  { title: "User Dashboard", desc: "Track real usage, favorites, and monthly plan allowances.", href: "/dashboard", icon: LayoutDashboard },
  { title: "AI-Powered RAG Intelligence", desc: "Hybrid vector + keyword retrieval with source citations.", href: "/admin", icon: Database },
  { title: "Subscription Plans", desc: "Free, Pro, and Premium tiers with server-enforced quotas.", href: "/pricing", icon: Sparkles }
];

const HOW_IT_WORKS = [
  { step: "01", title: "Enter your idea", text: "Start with a rough text prompt, image, voice note, or template." },
  { step: "02", title: "Select platform & settings", text: "Pick ChatGPT, Gemini, Claude, Cursor, Midjourney, style, and depth." },
  { step: "03", title: "Let PromptX AI enhance it", text: "Our engine structures context, constraints, output format, and quality score." },
  { step: "04", title: "Copy, save, compare or refine", text: "Use 3 alternatives, inspect Before/After, or iterate with version history." }
];

const FAQS = [
  { q: "What is PromptX AI?", a: "PromptX AI is a SaaS platform that transforms ordinary or incomplete prompts into structured, platform-optimized prompts with explainable quality scoring." },
  { q: "How does prompt enhancement work?", a: "The backend validates your input, applies platform and category rules, optionally retrieves authorized RAG knowledge, calls the configured LLM provider, and scores the result." },
  { q: "Which AI platforms are supported?", a: "ChatGPT, Google Gemini, Claude, Google Antigravity, GitHub Copilot, Cursor AI, Midjourney, DALL·E & Image AI, AI Video AI, and Universal AI Prompts." },
  { q: "What is the AI Prompt Quality Score?", a: "An internal 0–100 estimate across 8 dimensions (Clarity, Context, Specificity, Structure, Completeness, Constraints, Expected Output, Platform Suitability)." },
  { q: "What is RAG?", a: "Retrieval-Augmented Generation retrieves verified reference snippets from authorized documents using hybrid vector and keyword search to ground enhancements." },
  { q: "Can I create custom prompts?", a: "Yes. The Custom Prompt Builder lets you assemble, reorder, and preview Role, Objective, Context, Constraints, Examples, and Output Format." },
  { q: "Can I save prompt history?", a: "Yes, authenticated users with Supabase configured can save prompts, organize them into folders and tags, and manage version history." },
  { q: "What are the subscription plans?", a: "Free, Pro, and Premium plans with centralized monthly allowances enforced on the server." },
  { q: "How are usage limits calculated?", a: "Usage is tracked per billing period and category (enhancements, alternatives, image, voice, RAG) using atomic server-side quota checks." },
  { q: "How is user data protected?", a: "All provider keys remain server-side, database tables use Row Level Security (RLS), and payment signatures/webhooks are verified with HMAC-SHA256." }
];

export default function HomePage() {
  return (
    <div className="container space-y-20 py-12">
      {/* HERO */}
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <Badge variant="secondary" className="gap-2 px-3 py-1 text-foreground">
            <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
            Minimalist AI Prompt Engineering Platform
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Transform Your Ideas Into{" "}
            <span className="underline decoration-brand/80 decoration-4 underline-offset-4">
              Powerful AI Prompts.
            </span>
          </h1>
          <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
            PromptX AI intelligently transforms simple ideas into clear, structured, powerful
            prompts for leading AI platforms.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" variant="brand" asChild>
              <Link href="/enhance">
                Enhance My Prompt <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link href="#features">Explore Features</Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-muted p-4 text-xs">
            <p className="font-semibold uppercase tracking-wide text-muted-foreground">Example Transformation</p>
            <p className="mt-1.5 text-foreground">
              <span className="font-semibold text-muted-foreground">Before:</span> &ldquo;Create a website for my business.&rdquo;
            </p>
            <p className="mt-1.5 text-emerald-700">
              <span className="font-semibold">After:</span> Structured Role, Target Audience, Required
              Pages, Accessibility (WCAG AA), Security, and Expected Deliverables.
            </p>
          </div>
        </div>

        <HeroCanvasPlaceholder />
      </section>

      {/* SUPPORTED PLATFORMS */}
      <MotionSection className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight">
            Compatible With Leading AI Platforms
          </h2>
          <span className="text-xs text-muted-foreground">
            Platform-aware structure without invented capabilities
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_PLATFORMS.map((p) => (
            <Badge key={p.id} variant="outline" className="px-3 py-1 text-xs">
              {p.name}
            </Badge>
          ))}
        </div>
      </MotionSection>

      {/* FEATURES */}
      <MotionSection className="space-y-6" delay={0.05}>
        <div id="features" className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight">Complete AI Prompt Studio</h2>
          <p className="text-sm text-muted-foreground">
            Every workflow connected to a unified, server-verified AI &amp; RAG architecture.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LANDING_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Link
                key={feat.title}
                href={feat.href}
                className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/40 hover:bg-muted"
              >
                <Icon className="h-5 w-5 text-brand transition-transform group-hover:scale-105" />
                <h3 className="mt-3 text-sm font-semibold text-foreground">{feat.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{feat.desc}</p>
              </Link>
            );
          })}
        </div>
      </MotionSection>

      {/* HOW IT WORKS */}
      <MotionSection className="space-y-6" delay={0.05}>
        <div id="how-it-works" className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight">How It Works</h2>
          <p className="text-sm text-muted-foreground">Four steps from rough thought to production prompt.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {HOW_IT_WORKS.map((item) => (
            <Card key={item.step} className="bg-muted">
              <CardHeader className="pb-2">
                <span className="text-xs font-bold text-brand">STEP {item.step}</span>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{item.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </MotionSection>

      {/* PRICING */}
      <MotionSection className="space-y-6" delay={0.05}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Plans &amp; Pricing</h2>
            <p className="text-sm text-muted-foreground">
              Transparent monthly &amp; yearly allowances synced with server entitlements.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/pricing">Full Plan Comparison</Link>
          </Button>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {CENTRALIZED_PLANS.map((plan) => (
            <Card key={plan.id} className={plan.id === "pro" ? "border-2 border-primary bg-muted" : ""}>
              <CardHeader>
                <CardTitle>{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
                <p className="pt-2 text-2xl font-bold">
                  ₹{plan.monthlyPriceInr}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (${plan.monthlyPriceUsd}/mo)
                  </span>
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button className="w-full" variant={plan.id === "pro" ? "brand" : "outline"} asChild>
                  <Link href="/pricing">Choose {plan.name}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </MotionSection>

      {/* FAQ */}
      <MotionSection className="space-y-4" delay={0.05}>
        <h2 className="text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="rounded-xl border border-border bg-muted p-4 text-sm"
            >
              <summary className="cursor-pointer font-semibold text-foreground">{item.q}</summary>
              <p className="mt-2 text-xs text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </MotionSection>
    </div>
  );
}
