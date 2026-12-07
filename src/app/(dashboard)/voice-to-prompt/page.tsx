"use client";

import * as React from "react";
import { Copy, Loader2, Mic, MicOff, Save, Sparkles, Trash2 } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/config/i18n";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { USER_CATEGORIES } from "@/config/categories";
import { ENHANCEMENT_DEPTHS, ENHANCEMENT_STYLES } from "@/config/styles-and-depths";
import { useLanguage } from "@/components/providers/language-provider";
import type {
  EnhancementDepth,
  EnhancementStyle,
  PlatformId,
  PromptEnhancementResult,
  UserCategoryId
} from "@/types";
import { QualityScoreCard } from "@/components/prompt-tools/quality-score-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function VoiceToPromptPage() {
  const { t, outputLanguage: defaultOutLang } = useLanguage();
  const [spokenLocale, setSpokenLocale] = React.useState("en-US");
  const [outputLanguage, setOutputLanguage] = React.useState(defaultOutLang);
  const [platformId, setPlatformId] = React.useState<PlatformId>("chatgpt");
  const [categoryId, setCategoryId] = React.useState<UserCategoryId>("general-professional");
  const [style, setStyle] = React.useState<EnhancementStyle>("professional");
  const [depth, setDepth] = React.useState<EnhancementDepth>("standard");

  const [isRecording, setIsRecording] = React.useState(false);
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [transcript, setTranscript] = React.useState("");
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<PromptEnhancementResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);

  React.useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  function startRecording() {
    setError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(
        "Browser speech recognition is not supported in this browser. You can still type or paste your spoken notes below."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = spokenLocale;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          parts.push(event.results[i][0].transcript);
        }
        setTranscript(parts.join(" ").trim());
      };
      rec.onerror = (ev) => {
        setError(`Microphone / speech recognition error: ${ev.error}.`);
        setIsRecording(false);
      };
      rec.onend = () => setIsRecording(false);

      recognitionRef.current = rec;
      setElapsedSec(0);
      setIsRecording(true);
      rec.start();
    } catch {
      setError("Could not access microphone. Check browser microphone permissions.");
      setIsRecording(false);
    }
  }

  function stopRecording() {
    recognitionRef.current?.stop();
    setIsRecording(false);
  }

  async function handleTransform() {
    if (transcript.trim().length < 3 || isGenerating) {
      setError("Record or enter at least 3 characters of spoken text.");
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      const spokenLangName =
        SUPPORTED_LANGUAGES.find((l) => l.speechLocale === spokenLocale)?.promptLanguageName || "English";

      const response = await fetch("/api/prompts/voice-to-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          spokenLanguage: spokenLangName,
          outputLanguage,
          platformId,
          categoryId,
          style,
          depth
        })
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message || "Failed to transform voice prompt.");
        return;
      }
      setResult(payload.data.enhancement);
    } catch {
      setError("Network error while transforming voice transcript.");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Voice AI</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.voiceToPrompt.title}</h1>
        <p className="text-sm text-muted-foreground">{t.voiceToPrompt.subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Microphone Capture</CardTitle>
          <CardDescription>
            Microphone access is requested only when you click Start Recording. Browser speech
            support varies by browser and language.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="voice-lang" className="text-xs font-medium">
                Spoken Language
              </label>
              <select
                id="voice-lang"
                value={spokenLocale}
                onChange={(e) => setSpokenLocale(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.speechLocale}>
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="voice-out-lang" className="text-xs font-medium">
                {t.common.outputLanguage}
              </label>
              <select
                id="voice-out-lang"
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
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <Button type="button" onClick={startRecording}>
                <Mic className="mr-2 h-4 w-4" /> {t.voiceToPrompt.startRecording}
              </Button>
            ) : (
              <Button type="button" variant="destructive" onClick={stopRecording}>
                <MicOff className="mr-2 h-4 w-4" /> {t.voiceToPrompt.stopRecording}
              </Button>
            )}
            {isRecording && (
              <Badge variant="default" className="animate-pulse">
                {t.voiceToPrompt.recordingActive} ({elapsedSec}s)
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTranscript("");
                setResult(null);
                setError(null);
              }}
            >
              <Trash2 className="mr-1.5 h-4 w-4" /> {t.common.clear}
            </Button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="voice-transcript" className="text-xs font-medium">
              Editable Transcript
            </label>
            <Textarea
              id="voice-transcript"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Your spoken transcript will appear here (or type/edit directly)..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <select
              aria-label="Platform"
              value={platformId}
              onChange={(e) => setPlatformId(e.target.value as PlatformId)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              {SUPPORTED_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value as UserCategoryId)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              {USER_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Style"
              value={style}
              onChange={(e) => setStyle(e.target.value as EnhancementStyle)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              {ENHANCEMENT_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Depth"
              value={depth}
              onChange={(e) => setDepth(e.target.value as EnhancementDepth)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              {ENHANCEMENT_DEPTHS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}

          <Button type="button" size="lg" onClick={handleTransform} disabled={isGenerating}>
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t.common.loading}
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" /> {t.voiceToPrompt.generateBtn}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <section className="space-y-6">
          <Card className="border-cyan-500/40">
            <CardHeader>
              <CardTitle>Enhanced Voice Prompt</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="whitespace-pre-wrap rounded-md border border-border bg-background/80 p-3 font-mono text-xs">
                {result.enhancedPrompt}
              </pre>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(result.enhancedPrompt);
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
                  onClick={async () => {
                    await fetch("/api/prompts/save", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ ...result, sourceType: "voice" })
                    });
                  }}
                >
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
