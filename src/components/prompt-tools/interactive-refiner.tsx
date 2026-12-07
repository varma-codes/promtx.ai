"use client";

import * as React from "react";
import { Copy, Download, History, Loader2, RotateCcw, Wand2 } from "lucide-react";
import type {
  EnhancementDepth,
  EnhancementStyle,
  PlatformId,
  PromptVersion,
  UserCategoryId
} from "@/types";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const SUGGESTED_REFINEMENTS = [
  "Make it shorter",
  "Make it more professional",
  "Add technical details",
  "Make it beginner-friendly",
  "Add examples",
  "Improve the output format",
  "Add more constraints",
  "Make it suitable for academic research"
];

interface InteractiveRefinerProps {
  promptId: string;
  versions: PromptVersion[];
  activeVersionIndex: number;
  platformId: PlatformId;
  categoryId: UserCategoryId;
  style: EnhancementStyle;
  depth: EnhancementDepth;
  outputLanguage: string;
  onNewVersion: (version: PromptVersion, notes: string) => void;
  onSelectVersion: (index: number) => void;
}

export function InteractiveRefiner({
  promptId,
  versions,
  activeVersionIndex,
  platformId,
  categoryId,
  style,
  depth,
  outputLanguage,
  onNewVersion,
  onSelectVersion
}: InteractiveRefinerProps) {
  const activeVersion = versions[activeVersionIndex];
  const [targetPlatform, setTargetPlatform] = React.useState<PlatformId>(platformId);
  const [instruction, setInstruction] = React.useState("");
  const [compareIndex, setCompareIndex] = React.useState<number | null>(null);
  const [isRefining, setIsRefining] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setTargetPlatform(platformId);
  }, [platformId]);

  async function handleRefine(customInstr?: string) {
    const text = (customInstr ?? instruction).trim();
    if (!activeVersion || text.length < 3) {
      setError("Enter a refinement instruction (at least 3 characters).");
      return;
    }

    setError(null);
    setNotes(null);
    setIsRefining(true);
    try {
      const response = await fetch("/api/prompts/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptId,
          currentPrompt: activeVersion.content,
          refinementInstruction: text,
          platformId: targetPlatform,
          categoryId,
          style,
          depth,
          outputLanguage,
          currentVersionNumber: versions.length
        })
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message || "Failed to refine prompt.");
        return;
      }
      onNewVersion(payload.data.version, payload.data.improvementNotes);
      setNotes(payload.data.improvementNotes);
      setInstruction("");
    } catch {
      setError("Network error while refining prompt.");
    } finally {
      setIsRefining(false);
    }
  }

  async function copyVersion(v: PromptVersion) {
    await navigator.clipboard.writeText(v.content);
    setCopiedId(v.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function downloadVersion(v: PromptVersion) {
    const blob = new Blob([v.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `promptx-v${v.versionNumber}-${v.targetPlatform}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!activeVersion) return null;

  const comparedVersion = compareIndex !== null ? versions[compareIndex] : null;

  return (
    <Card className="border-violet-500/30">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>AI Interactive Refinement &amp; Version History</CardTitle>
            <CardDescription>
              Refine your prompt with natural-language instructions while preserving earlier versions.
            </CardDescription>
          </div>
          <Badge variant="secondary">
            Active: v{activeVersion.versionNumber} ({activeVersion.qualityScore.overall}/100)
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Current Prompt (v{activeVersion.versionNumber})
          </label>
          <Textarea
            readOnly
            value={activeVersion.content}
            className="min-h-[150px] font-mono text-xs"
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_REFINEMENTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setInstruction(chip)}
                className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-cyan-400 hover:text-cyan-300"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
            <Input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Enter refinement instruction (e.g., Make it shorter and add JSON output)..."
            />
            <select
              aria-label="Refinement target platform"
              value={targetPlatform}
              onChange={(e) => setTargetPlatform(e.target.value as PlatformId)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {SUPPORTED_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button type="button" onClick={() => handleRefine()} disabled={isRefining}>
              {isRefining ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Refining...
                </>
              ) : (
                <>
                  <Wand2 className="mr-2 h-4 w-4" /> Refine
                </>
              )}
            </Button>
          </div>

          {error && (
            <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}
          {notes && (
            <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-3 text-xs text-cyan-200">
              <span className="font-semibold">Refinement notes:</span> {notes}
            </div>
          )}
        </div>

        {/* Version History */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <History className="h-4 w-4 text-violet-400" />
            <span>Version History ({versions.length})</span>
          </div>

          <div className="space-y-2">
            {versions.map((ver, idx) => (
              <div
                key={ver.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={idx === activeVersionIndex ? "default" : "outline"}>
                      v{ver.versionNumber}
                    </Badge>
                    <Badge variant="muted">{ver.targetPlatform}</Badge>
                    <span className="text-xs font-medium">
                      Score: {ver.qualityScore.overall}/100
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {ver.refinementInstruction} • {new Date(ver.createdAt).toLocaleTimeString()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={idx === activeVersionIndex ? "secondary" : "outline"}
                    onClick={() => onSelectVersion(idx)}
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                    {idx === activeVersionIndex ? "Active" : "Restore"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCompareIndex(compareIndex === idx ? null : idx)}
                  >
                    {compareIndex === idx ? "Hide Compare" : "Compare"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => copyVersion(ver)}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    {copiedId === ver.id ? "Copied" : "Copy"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => downloadVersion(ver)}>
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {comparedVersion && comparedVersion.id !== activeVersion.id && (
            <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-4 md:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs font-semibold">
                  Selected Comparison: v{comparedVersion.versionNumber}
                </p>
                <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded border border-border p-2.5 font-mono text-xs">
                  {comparedVersion.content}
                </pre>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-cyan-300">
                  Active Version: v{activeVersion.versionNumber}
                </p>
                <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded border border-cyan-500/40 p-2.5 font-mono text-xs">
                  {activeVersion.content}
                </pre>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
