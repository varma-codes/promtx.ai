"use client";

import * as React from "react";
import { Languages, Loader2, Save } from "lucide-react";
import { SUPPORTED_LANGUAGES, type SupportedLocale } from "@/config/i18n";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export default function LanguageSettingsPage() {
  const { uiLanguage, outputLanguage, setUiLanguage, setOutputLanguage, t } = useLanguage();
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);
  const [sourcePrompt, setSourcePrompt] = React.useState("");
  const [targetLang, setTargetLang] = React.useState("Telugu");
  const [translated, setTranslated] = React.useState("");
  const [isTranslating, setIsTranslating] = React.useState(false);
  const [translateError, setTranslateError] = React.useState<string | null>(null);

  async function savePreferences() {
    setSavedNotice(null);
    const res = await fetch("/api/preferences/language", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uiLanguage, defaultOutputLanguage: outputLanguage })
    });
    const payload = await res.json();
    setSavedNotice(
      payload.persisted
        ? "Preferences saved to your account."
        : "Preferences saved for this browser session."
    );
  }

  async function handleTranslate() {
    if (sourcePrompt.trim().length < 3 || isTranslating) return;
    setTranslateError(null);
    setIsTranslating(true);
    try {
      const res = await fetch("/api/prompts/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          promptText: sourcePrompt,
          targetLanguage: targetLang,
          preserveTechnicalTerms: true
        })
      });
      const payload = await res.json();
      if (!res.ok) {
        setTranslateError(payload?.error?.message || "Translation failed.");
        return;
      }
      setTranslated(payload.data.translatedPrompt);
    } catch {
      setTranslateError("Network error while translating prompt.");
    } finally {
      setIsTranslating(false);
    }
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Multi-language</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.settings.title}</h1>
        <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Language Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="pref-ui" className="text-xs font-medium">
                {t.common.interfaceLanguage}
              </label>
              <select
                id="pref-ui"
                value={uiLanguage}
                onChange={(e) => setUiLanguage(e.target.value as SupportedLocale)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pref-out" className="text-xs font-medium">
                {t.common.outputLanguage}
              </label>
              <select
                id="pref-out"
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

          {savedNotice && <p className="text-xs text-emerald-700">{savedNotice}</p>}
          <Button type="button" onClick={savePreferences}>
            <Save className="mr-2 h-4 w-4" /> {t.settings.savePreferences}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Prompt Translator</CardTitle>
          <CardDescription>
            Translate prompts across supported languages while preserving technical terms and code.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={sourcePrompt}
            onChange={(e) => setSourcePrompt(e.target.value)}
            placeholder="Paste a prompt to translate..."
          />
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Target translation language"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.promptLanguageName}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
            <Button type="button" onClick={handleTranslate} disabled={isTranslating}>
              {isTranslating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Translating...
                </>
              ) : (
                <>
                  <Languages className="mr-2 h-4 w-4" /> Translate Prompt
                </>
              )}
            </Button>
          </div>
          {translateError && (
            <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
              {translateError}
            </div>
          )}
          {translated && <Textarea readOnly value={translated} className="min-h-[120px] font-mono text-xs" />}
        </CardContent>
      </Card>
    </div>
  );
}
