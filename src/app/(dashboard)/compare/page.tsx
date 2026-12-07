"use client";

import * as React from "react";
import { Copy, Loader2, Plus, Scale, Trash2 } from "lucide-react";
import type { PlatformId, PromptComparisonResult, UserCategoryId } from "@/types";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { USER_CATEGORIES } from "@/config/categories";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface PromptEntryInput {
  label: string;
  prompt: string;
}

export default function ComparePromptsPage() {
  const [prompts, setPrompts] = React.useState<PromptEntryInput[]>([
    { label: "Prompt A", prompt: "" },
    { label: "Prompt B", prompt: "" }
  ]);
  const [platformId, setPlatformId] = React.useState<PlatformId>("chatgpt");
  const [categoryId, setCategoryId] = React.useState<UserCategoryId>("general-professional");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<PromptComparisonResult | null>(null);
  const [copiedCombined, setCopiedCombined] = React.useState(false);

  function addPromptSlot() {
    if (prompts.length >= 5) return;
    const letter = String.fromCharCode(65 + prompts.length);
    setPrompts([...prompts, { label: `Prompt ${letter}`, prompt: "" }]);
  }

  function removePromptSlot(index: number) {
    if (prompts.length <= 2) return;
    setPrompts(prompts.filter((_, i) => i !== index));
  }

  function updatePrompt(index: number, patch: Partial<PromptEntryInput>) {
    setPrompts(prompts.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function handleCompare(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;
    setError(null);

    if (prompts.some((p) => p.prompt.trim().length < 3)) {
      setError("Every prompt must contain at least 3 characters.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/prompts/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompts, platformId, categoryId })
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message || "Failed to compare prompts.");
        return;
      }
      setResult(payload.data);
    } catch {
      setError("Network error while comparing prompts.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Prompt Comparison Engine</Badge>
        <h1 className="text-3xl font-bold tracking-tight">Compare Prompts</h1>
        <p className="text-sm text-muted-foreground">
          Evaluate two or more prompts side-by-side across all 8 quality dimensions and synthesize
          the strongest elements.
        </p>
      </div>

      <form onSubmit={handleCompare} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Comparison Settings</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="cmp-platform" className="text-sm font-medium">
                Target AI Platform
              </label>
              <select
                id="cmp-platform"
                value={platformId}
                onChange={(e) => setPlatformId(e.target.value as PlatformId)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {SUPPORTED_PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="cmp-category" className="text-sm font-medium">
                Comparison Category
              </label>
              <select
                id="cmp-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value as UserCategoryId)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {USER_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {prompts.map((entry, idx) => (
            <Card key={idx}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Input
                    value={entry.label}
                    onChange={(e) => updatePrompt(idx, { label: e.target.value })}
                    className="h-8 max-w-[180px] text-sm font-semibold"
                  />
                  {prompts.length > 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removePromptSlot(idx)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={entry.prompt}
                  onChange={(e) => updatePrompt(idx, { prompt: e.target.value })}
                  placeholder={`Paste ${entry.label} here...`}
                />
              </CardContent>
            </Card>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Comparing Prompts...
              </>
            ) : (
              <>
                <Scale className="mr-2 h-4 w-4" /> Start Comparison
              </>
            )}
          </Button>
          {prompts.length < 5 && (
            <Button type="button" variant="outline" onClick={addPromptSlot}>
              <Plus className="mr-2 h-4 w-4" /> Add Prompt
            </Button>
          )}
        </div>
      </form>

      {result && (
        <section className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {result.items.map((item) => (
              <Card key={item.id} className="border-cyan-500/30">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{item.label}</CardTitle>
                    <Badge variant="default">{item.qualityScore.overall}/100</Badge>
                  </div>
                  <CardDescription>{item.wordCount} words</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <p className="font-semibold">Strengths</p>
                  <ul className="space-y-1 text-muted-foreground">
                    {item.qualityScore.strengths.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                  {item.qualityScore.weaknesses.length > 0 && (
                    <>
                      <p className="pt-2 font-semibold">Weaknesses</p>
                      <ul className="space-y-1 text-muted-foreground">
                        {item.qualityScore.weaknesses.map((w) => (
                          <li key={w}>• {w}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Criterion-by-Criterion Matrix</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-4">Criterion</th>
                    {result.items.map((item) => (
                      <th key={item.id} className="py-2 pr-4">
                        {item.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.criterionMatrix.map((row) => (
                    <tr key={row.criterion} className="border-b border-border/50">
                      <td className="py-2 pr-4 font-medium">{row.label}</td>
                      {result.items.map((item) => (
                        <td key={item.id} className="py-2 pr-4">
                          {row.scores[item.label]}/100
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Analysis &amp; Reasoning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-muted-foreground">{result.reasoning}</p>
              <div className="grid gap-4 md:grid-cols-3 text-xs">
                <div>
                  <h4 className="font-semibold">Key Differences</h4>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {result.keyDifferences.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold">Missing Information</h4>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {result.missingInformation.map((m) => (
                      <li key={m}>• {m}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold">Suggested Improvements</h4>
                  <ul className="mt-1 space-y-1 text-muted-foreground">
                    {result.suggestedImprovements.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {result.combinedPrompt && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-cyan-300">
                      Synthesized Best-of-Both Prompt
                    </h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(result.combinedPrompt || "");
                        setCopiedCombined(true);
                        setTimeout(() => setCopiedCombined(false), 1800);
                      }}
                    >
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      {copiedCombined ? "Copied" : "Copy Combined"}
                    </Button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-md border border-cyan-500/40 bg-background/70 p-3 font-mono text-xs">
                    {result.combinedPrompt}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
