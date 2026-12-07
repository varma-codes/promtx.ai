"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Heart, Search, Sparkles, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface HistoryRecord {
  id: string;
  title?: string;
  original_prompt: string;
  enhanced_prompt: string;
  platform_id: string;
  category_id: string;
  quality_score?: number;
  source_type?: string;
  is_favorite?: boolean;
  created_at: string;
}

export default function HistoryPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [items, setItems] = React.useState<HistoryRecord[]>([]);
  const [query, setQuery] = React.useState("");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(async () => {
    setError(null);
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (favoritesOnly) params.set("favorites", "true");
    try {
      const res = await fetch(`/api/history?${params.toString()}`);
      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.error?.message || "Could not load prompt history.");
        setItems([]);
        return;
      }
      setItems(payload.items || []);
    } catch {
      setError("Network error while loading prompt history.");
    }
  }, [query, favoritesOnly]);

  React.useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function toggleFavorite(rec: HistoryRecord) {
    await fetch(`/api/history/${rec.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: !rec.is_favorite })
    });
    loadHistory();
  }

  async function deleteRecord(id: string) {
    if (!window.confirm("Delete this prompt history record permanently?")) return;
    await fetch(`/api/history/${id}`, { method: "DELETE" });
    loadHistory();
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Prompt History</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.history.title}</h1>
        <p className="text-sm text-muted-foreground">{t.history.subtitle}</p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-6">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.common.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Button
            type="button"
            variant={favoritesOnly ? "default" : "outline"}
            onClick={() => setFavoritesOnly((f) => !f)}
          >
            <Heart className="mr-1.5 h-4 w-4" /> Favorites
          </Button>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-md border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
          {error}
        </div>
      )}

      {!error && items.length === 0 && (
        <div className="rounded-md border border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          {t.history.empty}
        </div>
      )}

      <div className="space-y-3">
        {items.map((rec) => (
          <Card key={rec.id}>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {rec.title || rec.original_prompt.slice(0, 60)}
                </CardTitle>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{rec.platform_id}</Badge>
                  <Badge variant="outline">{rec.category_id}</Badge>
                  {rec.source_type && <Badge variant="muted">{rec.source_type}</Badge>}
                  {rec.quality_score !== undefined && (
                    <Badge variant="default">{rec.quality_score}/100</Badge>
                  )}
                </div>
              </div>
              <CardDescription>{new Date(rec.created_at).toLocaleString()}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="line-clamp-3 font-mono text-xs text-muted-foreground">
                {rec.enhanced_prompt}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    sessionStorage.setItem("promptx_prefill", rec.enhanced_prompt);
                    router.push("/enhance");
                  }}
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Reuse
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => navigator.clipboard.writeText(rec.enhanced_prompt)}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> {t.common.copy}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([rec.enhanced_prompt], { type: "text/plain" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `promptx-${rec.id}.txt`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" /> {t.common.download}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => toggleFavorite(rec)}>
                  <Heart className={`mr-1.5 h-3.5 w-3.5 ${rec.is_favorite ? "fill-pink-500 text-pink-500" : ""}`} />
                  Favorite
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => deleteRecord(rec.id)}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" /> {t.common.delete}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
