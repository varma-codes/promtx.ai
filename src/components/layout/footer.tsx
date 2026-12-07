import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-background/90 py-12">
      <div className="container grid gap-8 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <span>PromptX AI</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Convert ordinary ideas into structured, platform-optimized prompts with quality scoring
            and RAG intelligence.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-semibold text-foreground">Product</h3>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/enhance" className="hover:text-cyan-300">AI Prompt Enhancer</Link></li>
            <li><Link href="/image-to-prompt" className="hover:text-cyan-300">Image-to-Prompt</Link></li>
            <li><Link href="/voice-to-prompt" className="hover:text-cyan-300">Voice-to-Prompt</Link></li>
            <li><Link href="/builder" className="hover:text-cyan-300">Custom Prompt Builder</Link></li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-semibold text-foreground">Platform</h3>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/library" className="hover:text-cyan-300">Prompt Library</Link></li>
            <li><Link href="/compare" className="hover:text-cyan-300">Prompt Comparison</Link></li>
            <li><Link href="/pricing" className="hover:text-cyan-300">Pricing &amp; Plans</Link></li>
            <li><Link href="/api/docs" className="hover:text-cyan-300">API Documentation</Link></li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-semibold text-foreground">Support &amp; Trust</h3>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/support" className="hover:text-cyan-300">Help &amp; Support</Link></li>
            <li><Link href="/settings/language" className="hover:text-cyan-300">Language Settings</Link></li>
            <li><Link href="/subscription" className="hover:text-cyan-300">Manage Subscription</Link></li>
          </ul>
        </div>
      </div>

      <div className="container mt-8 flex flex-col items-center justify-between gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
        <p>© {new Date().getFullYear()} PromptX AI. All rights reserved.</p>
        <p>Built with Next.js, TypeScript, Supabase, and provider-agnostic AI architecture.</p>
      </div>
    </footer>
  );
}
