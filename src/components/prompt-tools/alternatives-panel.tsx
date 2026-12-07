"use client";

import * as React from "react";
import { Copy, Download, Loader2, Save, Sparkles, Wand2 } from "lucide-react";
import type { AlternativePromptVariant } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AlternativesPanelProps {
  alternatives: AlternativePromptVariant[];
  isLoading: boolean;
  onGenerate: () => void;
  onRefineVariant: (variant: AlternativePromptVariant) => void;
  onSaveVariant: (variant: AlternativePromptVariant) => void;
}

const LEVEL_STYLES: Record<AlternativePromptVariant["level"], string> = {
  simple: "border-cyan-500/40 bg-cyan-950/20",
  advanced: "border-blue-500/40 bg-blue-950/20",
  expert: "border-violet-500/40 bg-violet-950/20"
};

export function AlternativesPanel({
  alternatives,
  isLoading,
  onGenerate,
  onRefineVariant,
  onSaveVariant
}: AlternativesPanelProps) {
  const [viewMode, setViewMode] = React.useState<"cards" | "tabs">("cards");
  const [activeTab, setActiveTab] = React.useState<AlternativePromptVariant["level"]>("simple");
  const [copiedLevel, setCopiedLevel] = React.useState<string | null>(null);

  async function handleCopy(variant: AlternativePromptVariant) {
    await navigator.clipboard.writeText(variant.prompt);
    setCopiedLevel(variant.level);
    setTimeout(() => setCopiedLevel(null), 1800);
  }

  function handleDownload(variant: AlternativePromptVariant) {
    const blob = new Blob([variant.prompt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptx-${variant.targetPlatform}-${variant.level}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const displayed =
    viewMode === "tabs"
      ? alternatives.filter((a) => a.level === activeTab)
      : alternatives;

  return (
    <Card className="border-border/80">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Three Alternative Prompts</CardTitle>
            <CardDescription>
              Simple, Advanced, and Expert variations tailored to your selected platform.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {alternatives.length > 0 && (
              <div className="flex rounded-md border border-border p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={cn(
                    "rounded px-2.5 py-1",
                    viewMode === "cards" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  )}
                >
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("tabs")}
                  className={cn(
                    "rounded px-2.5 py-1",
                    viewMode === "tabs" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  )}
                >
                  Tabs
                </button>
              </div>
            )}
            <Button type="button" size="sm" onClick={onGenerate} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {alternatives.length > 0 ? "Regenerate 3 Alternatives" : "Generate 3 Alternatives"}
                </>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      {alternatives.length > 0 && (
        <CardContent className="space-y-4">
          {viewMode === "tabs" && (
            <div className="flex flex-wrap gap-2">
              {alternatives.map((alt) => (
                <Button
                  key={alt.level}
                  type="button"
                  size="sm"
                  variant={activeTab === alt.level ? "default" : "outline"}
                  onClick={() => setActiveTab(alt.level)}
                >
                  {alt.title}
                </Button>
              ))}
            </div>
          )}

          <div className={cn("grid gap-4", viewMode === "cards" ? "lg:grid-cols-3" : "grid-cols-1")}>
            {displayed.map((variant) => (
              <div
                key={variant.level}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-4",
                  LEVEL_STYLES[variant.level]
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{variant.title}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">{variant.targetPlatform}</Badge>
                      <Badge variant="muted">{variant.wordCount} words</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{variant.description}</p>
                  <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-md border border-border/70 bg-background/80 p-3 font-mono text-xs">
                    {variant.prompt}
                  </pre>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Button type="button" size="sm" variant="secondary" onClick={() => handleCopy(variant)}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    {copiedLevel === variant.level ? "Copied" : "Copy"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleDownload(variant)}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => onSaveVariant(variant)}>
                    <Save className="mr-1.5 h-3.5 w-3.5" /> Save
                  </Button>
                  <Button type="button" size="sm" variant="default" onClick={() => onRefineVariant(variant)}>
                    <Wand2 className="mr-1.5 h-3.5 w-3.5" /> Refine
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
