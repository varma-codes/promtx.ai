"use client";

import * as React from "react";
import { Copy, Download, Loader2, RefreshCw, Save, Sparkles, Trash2 } from "lucide-react";
import type {
  AlternativePromptVariant,
  BeforeAfterComparison,
  EnhancementDepth,
  EnhancementStyle,
  PlatformId,
  PromptEnhancementResult,
  PromptVersion,
  UserCategoryId
} from "@/types";
import { getPlatformById } from "@/config/platforms";
import { getCategoryById } from "@/config/categories";
import { ENHANCEMENT_DEPTHS, ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import { analyzeBeforeAfter } from "@/services/ai/before-after-analyzer";
import { PlatformSelector } from "@/components/prompt-tools/platform-selector";
import { CategorySelector } from "@/components/prompt-tools/category-selector";
import { QualityScoreCard } from "@/components/prompt-tools/quality-score-card";
import { AlternativesPanel } from "@/components/prompt-tools/alternatives-panel";
import { BeforeAfterPanel } from "@/components/prompt-tools/before-after-panel";
import { InteractiveRefiner } from "@/components/prompt-tools/interactive-refiner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const OUTPUT_LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Japanese"];

export default function EnhanceWorkspacePage() {
  const [platformId, setPlatformId] = React.useState<PlatformId>("chatgpt");
  const [categoryId, setCategoryId] = React.useState<UserCategoryId>("business");
  const [style, setStyle] = React.useState<EnhancementStyle>("professional");
  const [customStyleInstruction, setCustomStyleInstruction] = React.useState("");
  const [depth, setDepth] = React.useState<EnhancementDepth>("standard");
  const [outputLanguage, setOutputLanguage] = React.useState("English");
  const [originalPrompt, setOriginalPrompt] = React.useState("");
  const [additionalInstructions, setAdditionalInstructions] = React.useState("");

  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingAlternatives, setIsLoadingAlternatives] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<PromptEnhancementResult | null>(null);
  const [editableEnhancedPrompt, setEditableEnhancedPrompt] = React.useState("");
  const [alternatives, setAlternatives] = React.useState<AlternativePromptVariant[]>([]);
  const [versions, setVersions] = React.useState<PromptVersion[]>([]);
  const [activeVersionIndex, setActiveVersionIndex] = React.useState(0);
  const [copied, setCopied] = React.useState(false);

  const refinerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const prefill = typeof window !== "undefined" ? sessionStorage.getItem("promptx_prefill") : null;
    if (prefill) {
      setOriginalPrompt(prefill);
      sessionStorage.removeItem("promptx_prefill");
    }
  }, []);

  const activePlatform = getPlatformById(platformId);
  const activeCategory = getCategoryById(categoryId);

  const beforeAfter: BeforeAfterComparison | null = React.useMemo(() => {
    if (!result) return null;
    return analyzeBeforeAfter({
      originalPrompt: result.originalPrompt,
      enhancedPrompt: editableEnhancedPrompt || result.enhancedPrompt,
      platformId: result.targetPlatform,
      categoryId: result.category,
      depth: result.depth
    });
  }, [result, editableEnhancedPrompt]);

  async function handleEnhance(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (isLoading) return;

    setErrorMessage(null);
    setStatusMessage(null);

    if (originalPrompt.trim().length < 3) {
      setErrorMessage("Please enter a prompt (at least 3 characters) before enhancing.");
      return;
    }

    if (style === "custom" && customStyleInstruction.trim().length < 3) {
      setErrorMessage("Please describe your Custom style preference (at least 3 characters).");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/prompts/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalPrompt,
          platformId,
          categoryId,
          style,
          depth,
          customStyleInstruction: style === "custom" ? customStyleInstruction : undefined,
          additionalInstructions: additionalInstructions.trim() || undefined,
          outputLanguage
        })
      });

      const payload = await response.json();
      if (!response.ok) {
        setErrorMessage(payload?.error?.message || "Failed to enhance prompt.");
        return;
      }

      const data: PromptEnhancementResult = payload.data;
      setResult(data);
      setEditableEnhancedPrompt(data.enhancedPrompt);
      setAlternatives([]);
      setVersions([
        {
          id: `${data.id}_v1`,
          promptId: data.id,
          versionNumber: 1,
          content: data.enhancedPrompt,
          refinementInstruction: "Initial AI Enhancement",
          targetPlatform: data.targetPlatform,
          settings: {
            categoryId: data.category,
            style: data.style,
            depth: data.depth,
            outputLanguage: data.outputLanguage
          },
          qualityScore: data.qualityScore,
          createdAt: data.createdAt
        }
      ]);
      setActiveVersionIndex(0);
      setStatusMessage("Prompt enhanced and scored successfully.");
    } catch {
      setErrorMessage("Network error while contacting the PromptX AI enhancement service.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGenerateAlternatives() {
    if (!result || isLoadingAlternatives) return;
    setErrorMessage(null);
    setIsLoadingAlternatives(true);
    try {
      const response = await fetch("/api/prompts/alternatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalPrompt: result.originalPrompt,
          enhancedPrompt: editableEnhancedPrompt || result.enhancedPrompt,
          platformId: result.targetPlatform,
          categoryId: result.category,
          style: result.style,
          depth: result.depth,
          additionalInstructions: additionalInstructions.trim() || undefined
        })
      });
      const payload = await response.json();
      if (!response.ok) {
        setErrorMessage(payload?.error?.message || "Failed to generate alternative prompts.");
        return;
      }
      setAlternatives(payload.data.alternatives);
    } catch {
      setErrorMessage("Network error while generating alternative prompts.");
    } finally {
      setIsLoadingAlternatives(false);
    }
  }

  async function savePromptToDb(promptText: string) {
    if (!result) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/prompts/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...result,
          enhancedPrompt: promptText
        })
      });
      const payload = await response.json();
      if (!response.ok) {
        setErrorMessage(payload?.error?.message || "Could not save prompt.");
        return;
      }
      setStatusMessage("Prompt saved to your PromptX AI library.");
    } catch {
      setErrorMessage("Network error while saving prompt.");
    }
  }

  async function handleCopy() {
    if (!editableEnhancedPrompt) return;
    await navigator.clipboard.writeText(editableEnhancedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload() {
    if (!editableEnhancedPrompt) return;
    const blob = new Blob([editableEnhancedPrompt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptx-${platformId}-${depth}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleClear() {
    setOriginalPrompt("");
    setAdditionalInstructions("");
    setCustomStyleInstruction("");
    setResult(null);
    setEditableEnhancedPrompt("");
    setAlternatives([]);
    setVersions([]);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function handleSelectVariantForRefine(variant: AlternativePromptVariant) {
    if (!result) return;
    const nextVersion: PromptVersion = {
      id: `${result.id}_alt_${Date.now()}`,
      promptId: result.id,
      versionNumber: versions.length + 1,
      content: variant.prompt,
      refinementInstruction: `Loaded ${variant.title} for refinement`,
      targetPlatform: variant.targetPlatform,
      settings: {
        categoryId: result.category,
        style: result.style,
        depth: result.depth,
        outputLanguage: result.outputLanguage
      },
      qualityScore: result.qualityScore,
      createdAt: new Date().toISOString()
    };
    const next = [...versions, nextVersion];
    setVersions(next);
    setActiveVersionIndex(next.length - 1);
    setEditableEnhancedPrompt(variant.prompt);
    refinerRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">PromptX AI Studio</Badge>
        <h1 className="text-3xl font-bold tracking-tight">AI Prompt Enhancer</h1>
        <p className="text-sm text-muted-foreground">
          Enhance prompts with platform optimization, quality scoring, three alternatives,
          before-and-after comparison, and interactive refinement.
        </p>
      </div>

      <form onSubmit={handleEnhance} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Target AI Platform</CardTitle>
            <CardDescription>
              Prompt structure adapts to the selected platform&apos;s verified capabilities.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <PlatformSelector value={platformId} onChange={setPlatformId} />
            {activePlatform && (
              <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{activePlatform.name} profile:</span>{" "}
                {activePlatform.formattingGuidance.join(" ")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Category, Enhancement Style, Depth &amp; Language</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium">Prompt Category</label>
              <CategorySelector value={categoryId} onChange={setCategoryId} />
              {activeCategory && (
                <p className="text-xs text-muted-foreground">
                  Recommended sections: {activeCategory.structureSections.join(" • ")}
                </p>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label htmlFor="enhancement-style" className="text-sm font-medium">
                  Enhancement Style
                </label>
                <select
                  id="enhancement-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as EnhancementStyle)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {ENHANCEMENT_STYLES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="enhancement-depth" className="text-sm font-medium">
                  Enhancement Depth
                </label>
                <select
                  id="enhancement-depth"
                  value={depth}
                  onChange={(e) => setDepth(e.target.value as EnhancementDepth)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {ENHANCEMENT_DEPTHS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {item.tagline}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="output-language" className="text-sm font-medium">
                  Output Language
                </label>
                <select
                  id="output-language"
                  value={outputLanguage}
                  onChange={(e) => setOutputLanguage(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {OUTPUT_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {style === "custom" && (
              <div className="space-y-2">
                <label htmlFor="custom-style" className="text-sm font-medium">
                  Custom Style Instructions
                </label>
                <Input
                  id="custom-style"
                  value={customStyleInstruction}
                  onChange={(e) => setCustomStyleInstruction(e.target.value)}
                  placeholder="Describe your preferred tone, structure, or formatting rules..."
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Your Prompt</CardTitle>
            <CardDescription>
              Enter your ordinary, rough, or incomplete prompt below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={originalPrompt}
              onChange={(e) => setOriginalPrompt(e.target.value)}
              placeholder='Example: "Create a website for my business."'
            />
            <Textarea
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="Optional additional instructions (target audience, tech stack, constraints, deliverables)..."
              className="min-h-[80px]"
            />

            {errorMessage && (
              <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                {errorMessage}
              </div>
            )}
            {statusMessage && (
              <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-3 text-sm text-cyan-200">
                {statusMessage}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enhancing Prompt...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" /> Enhance My Prompt
                  </>
                )}
              </Button>
              <Button type="button" variant="outline" onClick={handleClear} disabled={isLoading}>
                <Trash2 className="mr-2 h-4 w-4" /> Clear Input
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {result && (
        <section className="space-y-6" aria-live="polite">
          <Card className="border-cyan-500/40">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Enhanced Prompt Result</CardTitle>
                  <CardDescription>Detected task: {result.detectedTask}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">{result.targetPlatform}</Badge>
                  <Badge variant="outline">{result.category}</Badge>
                  <Badge variant="outline">{result.style}</Badge>
                  <Badge variant="secondary">{result.depth}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                id="enhanced-prompt-output"
                value={editableEnhancedPrompt}
                onChange={(e) => setEditableEnhancedPrompt(e.target.value)}
                className="min-h-[200px] font-mono text-xs sm:text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="default" size="sm" onClick={handleCopy}>
                  <Copy className="mr-2 h-4 w-4" /> {copied ? "Copied" : "Copy Enhanced Prompt"}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" /> Download Prompt
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => savePromptToDb(editableEnhancedPrompt)}
                >
                  <Save className="mr-2 h-4 w-4" /> Save Prompt
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleEnhance()}
                  disabled={isLoading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" /> Enhance Again
                </Button>
              </div>
            </CardContent>
          </Card>

          <QualityScoreCard score={result.qualityScore} />

          {result.ragUsed && result.ragCitations && result.ragCitations.length > 0 && (
            <Card className="border-cyan-500/30">
              <CardHeader>
                <CardTitle className="text-base">Retrieved Knowledge Sources</CardTitle>
                <CardDescription>
                  Authorized knowledge sources that informed this enhancement.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {result.ragCitations.map((cit, idx) => (
                  <div key={`${cit.sourceId}_${idx}`} className="rounded-lg border border-border bg-muted/20 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{cit.documentTitle}</span>
                      <Badge variant="outline">v{cit.sourceVersion}</Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Category: {cit.categoryId}
                      {cit.heading ? ` • Section: ${cit.heading}` : ""}
                      {cit.pageNumber ? ` • Page ${cit.pageNumber}` : ""}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {beforeAfter && (
            <BeforeAfterPanel
              comparison={beforeAfter}
              onRefineEnhanced={() => refinerRef.current?.scrollIntoView({ behavior: "smooth" })}
            />
          )}

          <AlternativesPanel
            alternatives={alternatives}
            isLoading={isLoadingAlternatives}
            onGenerate={handleGenerateAlternatives}
            onRefineVariant={handleSelectVariantForRefine}
            onSaveVariant={(v) => savePromptToDb(v.prompt)}
          />

          <div ref={refinerRef}>
            <InteractiveRefiner
              promptId={result.id}
              versions={versions}
              activeVersionIndex={activeVersionIndex}
              platformId={result.targetPlatform}
              categoryId={result.category}
              style={result.style}
              depth={result.depth}
              outputLanguage={result.outputLanguage}
              onNewVersion={(ver) => {
                const next = [...versions, ver];
                setVersions(next);
                setActiveVersionIndex(next.length - 1);
                setEditableEnhancedPrompt(ver.content);
              }}
              onSelectVersion={(idx) => {
                setActiveVersionIndex(idx);
                setEditableEnhancedPrompt(versions[idx].content);
              }}
            />
          </div>
        </section>
      )}
    </div>
  );
}
