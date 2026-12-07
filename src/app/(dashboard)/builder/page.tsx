"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, Download, RotateCcw, Save, Sparkles, X } from "lucide-react";
import type { BuilderSectionKey, CustomBuilderFields, PlatformId } from "@/types";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import {
  assembleCustomPrompt,
  BUILDER_SECTION_LABELS,
  DEFAULT_BUILDER_SECTION_ORDER
} from "@/services/prompt-builder/assembler";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export default function CustomBuilderPage() {
  const router = useRouter();
  const [title, setTitle] = React.useState("Untitled Custom Prompt");
  const [platformId, setPlatformId] = React.useState<PlatformId>("chatgpt");
  const [sectionOrder, setSectionOrder] = React.useState<BuilderSectionKey[]>(
    DEFAULT_BUILDER_SECTION_ORDER
  );
  const [fields, setFields] = React.useState<CustomBuilderFields>({});
  const [generatedPrompt, setGeneratedPrompt] = React.useState("");
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  const livePreview = React.useMemo(
    () => assembleCustomPrompt({ fields, sectionOrder, platformId }),
    [fields, sectionOrder, platformId]
  );

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    setSectionOrder(next);
  }

  function removeSection(key: BuilderSectionKey) {
    if (sectionOrder.length <= 1) return;
    setSectionOrder(sectionOrder.filter((k) => k !== key));
    setFields((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleGenerate() {
    setErrorMessage(null);
    if (!livePreview.trim()) {
      setErrorMessage("Fill in at least one section before generating your prompt.");
      return;
    }
    setGeneratedPrompt(livePreview);
    setStatusMessage("Structured prompt assembled.");
  }

  function handleEnhanceWithAI() {
    const text = (generatedPrompt || livePreview).trim();
    if (!text) {
      setErrorMessage("Add at least one field before sending to the AI Enhancer.");
      return;
    }
    sessionStorage.setItem("promptx_prefill", text);
    router.push("/enhance");
  }

  async function handleCopy() {
    const text = generatedPrompt || livePreview;
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownload() {
    const text = generatedPrompt || livePreview;
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptx-builder-${platformId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveDraft() {
    setErrorMessage(null);
    setStatusMessage(null);
    const assembledPrompt = generatedPrompt || livePreview;
    if (!assembledPrompt.trim()) {
      setErrorMessage("Add at least one field before saving a draft.");
      return;
    }
    try {
      const res = await fetch("/api/builder/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          targetPlatform: platformId,
          sectionOrder,
          fields,
          assembledPrompt
        })
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMessage(payload?.error?.message || "Could not save draft.");
        return;
      }
      setStatusMessage("Builder draft saved.");
    } catch {
      setErrorMessage("Network error while saving draft.");
    }
  }

  function handleReset() {
    setTitle("Untitled Custom Prompt");
    setFields({});
    setSectionOrder(DEFAULT_BUILDER_SECTION_ORDER);
    setGeneratedPrompt("");
    setErrorMessage(null);
    setStatusMessage(null);
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Custom Prompt Builder</Badge>
        <h1 className="text-3xl font-bold tracking-tight">Build a Prompt from Scratch</h1>
        <p className="text-sm text-muted-foreground">
          Fill only the sections you need, reorder or remove optional blocks, preview live, and
          send directly to the PromptX AI Enhancer.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Builder Configuration</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="builder-title" className="text-xs font-medium">
                  Draft Title
                </label>
                <Input
                  id="builder-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="builder-platform" className="text-xs font-medium">
                  Target AI Platform
                </label>
                <select
                  id="builder-platform"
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
            </CardContent>
          </Card>

          {sectionOrder.map((key, idx) => {
            const meta = BUILDER_SECTION_LABELS[key];
            return (
              <Card key={key}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">{meta.label}</CardTitle>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${meta.label} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sectionOrder.length - 1}
                        aria-label={`Move ${meta.label} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => removeSection(key)}
                        aria-label={`Remove ${meta.label}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={fields[key] ?? ""}
                    onChange={(e) => setFields((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={meta.placeholder}
                    className="min-h-[80px]"
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Live Preview & Actions */}
        <div className="space-y-4">
          <Card className="sticky top-20 border-cyan-500/30">
            <CardHeader>
              <CardTitle className="text-base">Live Prompt Preview</CardTitle>
              <CardDescription>
                Empty sections are omitted automatically; formatting adapts to {platformId}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <pre className="max-h-[420px] min-h-[200px] overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-background/80 p-3 font-mono text-xs">
                {generatedPrompt || livePreview || "Start filling any section on the left to preview your prompt..."}
              </pre>

              {errorMessage && (
                <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2.5 text-xs text-destructive">
                  {errorMessage}
                </div>
              )}
              {statusMessage && (
                <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-2.5 text-xs text-cyan-200">
                  {statusMessage}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={handleGenerate}>
                  Generate Prompt
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={handleEnhanceWithAI}>
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Enhance with AI
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleCopy}>
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleDownload}>
                  <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleSaveDraft}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={handleReset}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
