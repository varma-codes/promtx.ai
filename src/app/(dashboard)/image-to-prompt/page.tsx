"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, ImagePlus, Loader2, Save, Sparkles, Trash2 } from "lucide-react";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import { SUPPORTED_LANGUAGES } from "@/config/i18n";
import { useLanguage } from "@/components/providers/language-provider";
import { validateImageUpload } from "@/lib/validation/media-validation";
import type { EnhancementStyle, PlatformId } from "@/types";
import type { ImageToPromptResult } from "@/services/ai/image-to-prompt-service";
import { QualityScoreCard } from "@/components/prompt-tools/quality-score-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export default function ImageToPromptPage() {
  const router = useRouter();
  const { t, outputLanguage: defaultOutLang } = useLanguage();

  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [fileName, setFileName] = React.useState<string>("");
  const [platformId, setPlatformId] = React.useState<PlatformId>("midjourney");
  const [style, setStyle] = React.useState<EnhancementStyle>("detailed");
  const [outputLanguage, setOutputLanguage] = React.useState(defaultOutLang);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ImageToPromptResult | null>(null);
  const [editablePrompt, setEditablePrompt] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  const imagePlatforms = SUPPORTED_PLATFORMS.filter(
    (p) => p.modality === "image" || p.modality === "video" || p.id === "universal"
  );

  function handleFileSelected(file: File) {
    setError(null);
    setStatus(null);
    const check = validateImageUpload({ mimeType: file.type, sizeBytes: file.size });
    if (!check.valid) {
      setError(check.error || "Invalid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(String(reader.result));
      setFileName(file.name);
      setResult(null);
    };
    reader.readAsDataURL(file);
  }

  async function handleAnalyze() {
    if (!previewUrl || isLoading) return;
    setError(null);
    setStatus(null);
    setIsLoading(true);
    try {
      const response = await fetch("/api/prompts/image-to-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: previewUrl,
          platformId,
          style,
          outputLanguage
        })
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message || "Failed to analyze image.");
        return;
      }
      const data: ImageToPromptResult = payload.data;
      setResult(data);
      setEditablePrompt(data.analysis.mainPrompt);
    } catch {
      setError("Network error while contacting the Vision AI endpoint.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSaveToHistory() {
    if (!result) return;
    setError(null);
    const res = await fetch("/api/prompts/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        originalPrompt: `Image: ${fileName || "Uploaded image"}`,
        enhancedPrompt: editablePrompt,
        targetPlatform: platformId,
        category: "image-generation",
        style,
        depth: "standard",
        outputLanguage,
        qualityScore: result.qualityScore,
        sourceType: "image"
      })
    });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload?.error?.message || "Could not save prompt to history.");
      return;
    }
    setStatus("Saved to Prompt History.");
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Vision AI</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.imageToPrompt.title}</h1>
        <p className="text-sm text-muted-foreground">{t.imageToPrompt.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Upload Image</CardTitle>
            <CardDescription>{t.imageToPrompt.dropHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(file);
              }}
              className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-input bg-muted p-4 text-center transition-colors hover:bg-secondary"
            >
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Uploaded preview"
                  className="max-h-60 rounded-lg object-contain"
                />
              ) : (
                <div className="space-y-2 text-muted-foreground">
                  <ImagePlus className="mx-auto h-8 w-8 text-brand" />
                  <p className="text-xs">{t.imageToPrompt.dropHint}</p>
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
              />
            </label>

            {previewUrl && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate">{fileName}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setPreviewUrl(null);
                    setFileName("");
                    setResult(null);
                  }}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Generation Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="img-platform" className="text-xs font-medium">
                Target AI Platform
              </label>
              <select
                id="img-platform"
                value={platformId}
                onChange={(e) => setPlatformId(e.target.value as PlatformId)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {imagePlatforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="img-style" className="text-xs font-medium">
                Prompt Style
              </label>
              <select
                id="img-style"
                value={style}
                onChange={(e) => setStyle(e.target.value as EnhancementStyle)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {ENHANCEMENT_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="img-lang" className="text-xs font-medium">
                {t.common.outputLanguage}
              </label>
              <select
                id="img-lang"
                value={outputLanguage}
                onChange={(e) => setOutputLanguage(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.promptLanguageName}>
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
                {error}
              </div>
            )}
            {status && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                {status}
              </div>
            )}

            <Button type="button" size="lg" variant="brand" className="w-full" disabled={!previewUrl || isLoading} onClick={handleAnalyze}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t.common.loading}
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" /> {t.imageToPrompt.generateBtn}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {result && (
        <section className="space-y-6">
          <Card className="border-primary/40">
            <CardHeader>
              <CardTitle>Generated Image Prompt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={editablePrompt}
                onChange={(e) => setEditablePrompt(e.target.value)}
                className="min-h-[140px] font-mono text-xs"
              />
              <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-border p-3">
                  <p className="font-semibold">Subject &amp; Environment</p>
                  <p className="mt-1 text-muted-foreground">{result.analysis.subjectAndEnvironment}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="font-semibold">Composition &amp; Perspective</p>
                  <p className="mt-1 text-muted-foreground">{result.analysis.compositionAndPerspective}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="font-semibold">Lighting &amp; Color</p>
                  <p className="mt-1 text-muted-foreground">{result.analysis.lightingAndColor}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(editablePrompt);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> {copied ? t.common.copied : t.common.copy}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([editablePrompt], { type: "text/plain;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `promptx-image-${platformId}.txt`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" /> {t.common.download}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    sessionStorage.setItem("promptx_prefill", editablePrompt);
                    router.push("/enhance");
                  }}
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> {t.imageToPrompt.sendToEnhancer}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={handleSaveToHistory}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> {t.common.save}
                </Button>
              </div>
            </CardContent>
          </Card>

          <QualityScoreCard score={result.qualityScore} />
        </section>
      )}
    </div>
  );
}
