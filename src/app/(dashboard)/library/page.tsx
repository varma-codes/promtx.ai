"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Heart, Search, Sparkles } from "lucide-react";
import { TEMPLATE_CATEGORIES, type PromptTemplateItem } from "@/config/templates-seed";
import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function LibraryPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [platformId, setPlatformId] = React.useState("all");
  const [featuredOnly, setFeaturedOnly] = React.useState(false);
  const [items, setItems] = React.useState<PromptTemplateItem[]>([]);
  const [favorites, setFavorites] = React.useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (category !== "all") params.set("category", category);
    if (platformId !== "all") params.set("platformId", platformId);
    if (featuredOnly) params.set("featured", "true");

    fetch(`/api/templates?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .catch(() => {});
  }, [query, category, platformId, featuredOnly]);

  function applyTemplateInEnhancer(tpl: PromptTemplateItem) {
    sessionStorage.setItem("promptx_prefill", tpl.promptContent);
    router.push("/enhance");
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Prompt Library</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.library.title}</h1>
        <p className="text-sm text-muted-foreground">{t.library.subtitle}</p>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-[1fr_200px_180px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.common.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
          >
            <option value="all">All Categories</option>
            {TEMPLATE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by platform"
            value={platformId}
            onChange={(e) => setPlatformId(e.target.value)}
            className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
          >
            <option value="all">All Platforms</option>
            {SUPPORTED_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant={featuredOnly ? "default" : "outline"}
            onClick={() => setFeaturedOnly((f) => !f)}
          >
            Featured
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((tpl) => (
          <Card key={tpl.id} className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base">{tpl.title}</CardTitle>
                <button
                  type="button"
                  aria-label="Favorite template"
                  onClick={() => setFavorites((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }))}
                >
                  <Heart
                    className={`h-4 w-4 ${favorites[tpl.id] ? "fill-pink-500 text-pink-500" : "text-muted-foreground"}`}
                  />
                </button>
              </div>
              <CardDescription>{tpl.description}</CardDescription>
              <div className="flex flex-wrap gap-1 pt-1">
                <Badge variant="outline">{tpl.category}</Badge>
                <Badge variant="muted">{tpl.platformId}</Badge>
                {tpl.isVerifiedPlatform && <Badge variant="secondary">Verified</Badge>}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded border border-border bg-background/70 p-2.5 font-mono text-xs">
                {tpl.promptContent}
              </pre>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => applyTemplateInEnhancer(tpl)}>
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> {t.library.useInEnhancer}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(tpl.promptContent);
                    setCopiedId(tpl.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  {copiedId === tpl.id ? t.common.copied : t.common.copy}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
