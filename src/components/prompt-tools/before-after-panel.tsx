"use client";

import * as React from "react";
import { ArrowRightLeft, Copy, Download, Wand2 } from "lucide-react";
import type { BeforeAfterComparison } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BeforeAfterPanelProps {
  comparison: BeforeAfterComparison;
  onRefineEnhanced: () => void;
}

export function BeforeAfterPanel({ comparison, onRefineEnhanced }: BeforeAfterPanelProps) {
  const [layout, setLayout] = React.useState<"side-by-side" | "stacked">("side-by-side");
  const [copiedSide, setCopiedSide] = React.useState<"before" | "after" | null>(null);

  async function copyText(side: "before" | "after", text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedSide(side);
    setTimeout(() => setCopiedSide(null), 1800);
  }

  function downloadText(filename: string, text: string) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="border-border/80">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Before &amp; After Comparison</CardTitle>
            <CardDescription>
              Direct structural comparison between your original input and the enhanced prompt.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setLayout((l) => (l === "side-by-side" ? "stacked" : "side-by-side"))}
          >
            <ArrowRightLeft className="mr-2 h-4 w-4" />
            {layout === "side-by-side" ? "Switch to Stacked" : "Switch to Side-by-Side"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className={cn("grid gap-4", layout === "side-by-side" ? "md:grid-cols-2" : "grid-cols-1")}>
          {/* BEFORE */}
          <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/25 p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline">BEFORE</Badge>
                <span className="text-xs text-muted-foreground">
                  {comparison.originalWordCount} words
                </span>
              </div>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-md border border-border/60 bg-background/70 p-3 font-mono text-xs">
                {comparison.originalPrompt}
              </pre>
              {comparison.originalWeaknesses.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-foreground">Identified Weaknesses</p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {comparison.originalWeaknesses.map((w) => (
                      <li key={w}>• {w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => copyText("before", comparison.originalPrompt)}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copiedSide === "before" ? "Copied" : "Copy Original"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => downloadText("promptx-before.txt", comparison.originalPrompt)}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download
              </Button>
            </div>
          </div>

          {/* AFTER */}
          <div className="flex flex-col justify-between rounded-xl border border-primary/40 bg-muted p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="default">AFTER</Badge>
                <span className="text-xs font-medium text-emerald-700">
                  {comparison.enhancedWordCount} words
                </span>
              </div>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                {comparison.enhancedPrompt}
              </pre>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-foreground">What Changed</p>
                <p className="text-xs text-muted-foreground">{comparison.summary.whatChanged}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => copyText("after", comparison.enhancedPrompt)}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copiedSide === "after" ? "Copied" : "Copy Enhanced"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => downloadText("promptx-after.txt", comparison.enhancedPrompt)}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download
              </Button>
              <Button type="button" size="sm" variant="default" onClick={onRefineEnhanced}>
                <Wand2 className="mr-1.5 h-3.5 w-3.5" /> Refine Further
              </Button>
            </div>
          </div>
        </div>

        {/* Highlighted Real Improvements */}
        {comparison.highlightedImprovements.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Highlighted Improvements</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {comparison.highlightedImprovements.map((item) => (
                <div key={item.dimension} className="rounded-lg border border-border bg-muted p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{item.label}</span>
                    <Badge variant="muted">
                      {item.beforeScore} → {item.afterScore}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{item.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-border bg-muted/20 p-4 text-xs text-muted-foreground space-y-1.5">
          <p>
            <span className="font-semibold text-foreground">Why it changed:</span>{" "}
            {comparison.summary.whyItChanged}
          </p>
          <p>
            <span className="font-semibold text-foreground">How the new structure helps:</span>{" "}
            {comparison.summary.howStructureHelps}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
