import Link from "next/link";
import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted py-12">
      <div className="container grid gap-8 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-brand-foreground">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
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
            <li><Link href="/enhance" className="hover:text-foreground">AI Prompt Enhancer</Link></li>
            <li><Link href="/image-to-prompt" className="hover:text-foreground">Image-to-Prompt</Link></li>
            <li><Link href="/voice-to-prompt" className="hover:text-foreground">Voice-to-Prompt</Link></li>
            <li><Link href="/builder" className="hover:text-foreground">Custom Prompt Builder</Link></li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-semibold text-foreground">Platform</h3>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/library" className="hover:text-foreground">Prompt Library</Link></li>
            <li><Link href="/compare" className="hover:text-foreground">Prompt Comparison</Link></li>
            <li><Link href="/pricing" className="hover:text-foreground">Pricing &amp; Plans</Link></li>
            <li><Link href="/api/docs" className="hover:text-foreground">API Documentation</Link></li>
          </ul>
        </div>

        <div className="space-y-2 text-xs">
          <h3 className="font-semibold text-foreground">Support &amp; Trust</h3>
          <ul className="space-y-1.5 text-muted-foreground">
            <li><Link href="/support" className="hover:text-foreground">Help &amp; Support</Link></li>
            <li><Link href="/settings/language" className="hover:text-foreground">Language Settings</Link></li>
            <li><Link href="/subscription" className="hover:text-foreground">Manage Subscription</Link></li>
          </ul>
        </div>
      </div>

      <div className="container mt-8 flex flex-col items-center justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
        <p>© {new Date().getFullYear()} PromptX AI. All rights reserved.</p>
        <p>Built with Next.js, TypeScript, Supabase, and provider-agnostic AI architecture.</p>
      </div>
    </footer>
  );
}
