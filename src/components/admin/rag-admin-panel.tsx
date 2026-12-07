"use client";

import * as React from "react";
import { Database, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { DEFAULT_RAG_CATEGORIES } from "@/config/rag-categories";
import type { RAGKnowledgeSource } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AnalyticsPayload {
  knowledgeBase: {
    totalDocuments: number;
    totalChunks: number;
    totalEmbeddings: number;
    completedDocuments: number;
    failedDocuments: number;
    pendingJobs: number;
  };
  retrieval: {
    requestCount: number;
    avgLatencyMs: number;
    rerankingUsedCount: number;
  };
}

export function RAGAdminPanel() {
  const [sources, setSources] = React.useState<RAGKnowledgeSource[]>([]);
  const [analytics, setAnalytics] = React.useState<AnalyticsPayload | null>(null);
  const [title, setTitle] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("general-ai-prompting");
  const [file, setFile] = React.useState<File | null>(null);
  const [urlInput, setUrlInput] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      const [kRes, aRes] = await Promise.all([
        fetch(`/api/rag/knowledge?q=${encodeURIComponent(searchQuery)}`),
        fetch("/api/rag/analytics")
      ]);
      if (kRes.ok) {
        const kd = await kRes.json();
        setSources(kd.items || []);
      }
      if (aRes.ok) {
        setAnalytics(await aRes.json());
      }
    } catch {
      // ignore transient refresh error
    }
  }, [searchQuery]);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleFileUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setMessage(null);
    const form = new FormData();
    form.append("file", file);
    form.append("title", title || file.name);
    form.append("categoryId", categoryId);
    const res = await fetch("/api/rag/knowledge/upload", { method: "POST", body: form });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload?.error?.message || "Upload failed.");
      return;
    }
    setMessage("Knowledge document queued for background ingestion.");
    setTitle("");
    setFile(null);
    setTimeout(refresh, 300);
  }

  async function handleUrlIngest() {
    if (!urlInput.trim()) return;
    setError(null);
    setMessage(null);
    const res = await fetch("/api/rag/knowledge/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlInput.trim(), title: title || urlInput.trim(), categoryId })
    });
    const payload = await res.json();
    if (!res.ok) {
      setError(payload?.error?.message || "URL ingestion failed.");
      return;
    }
    setMessage("Approved URL queued for ingestion.");
    setUrlInput("");
    setTimeout(refresh, 300);
  }

  return (
    <div className="space-y-6">
      {analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Documents</CardDescription>
              <CardTitle className="text-2xl">{analytics.knowledgeBase.totalDocuments}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Chunks / Embeddings</CardDescription>
              <CardTitle className="text-2xl">
                {analytics.knowledgeBase.totalChunks} / {analytics.knowledgeBase.totalEmbeddings}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Completed / Failed</CardDescription>
              <CardTitle className="text-2xl">
                {analytics.knowledgeBase.completedDocuments} / {analytics.knowledgeBase.failedDocuments}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Retrievals / Avg Latency</CardDescription>
              <CardTitle className="text-2xl">
                {analytics.retrieval.requestCount} ({analytics.retrieval.avgLatencyMs}ms)
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4 text-brand" /> Ingest Knowledge Source
          </CardTitle>
          <CardDescription>
            Upload PDF, DOCX, TXT, MD, CSV (max 10 MB) or ingest an approved HTTPS URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleFileUpload} className="grid gap-3 sm:grid-cols-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title..."
            />
            <select
              aria-label="Knowledge category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              {DEFAULT_RAG_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Input
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <Button type="submit" disabled={!file}>
              <Upload className="mr-2 h-4 w-4" /> Upload &amp; Process
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            <Input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://platform.openai.com/docs/guides/prompt-engineering"
              className="flex-1 min-w-[240px]"
            />
            <Button type="button" variant="secondary" onClick={handleUrlIngest}>
              Add Approved URL
            </Button>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
          {message && <p className="text-xs text-emerald-700">{message}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Knowledge Sources ({sources.length})</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sources..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {sources.length === 0 ? (
            <p className="text-xs text-muted-foreground">No knowledge sources ingested yet.</p>
          ) : (
            sources.map((src) => (
              <div
                key={src.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{src.title}</span>
                    <Badge variant="outline">{src.fileType}</Badge>
                    <Badge variant="muted">{src.categoryId}</Badge>
                    <Badge variant={src.status === "failed" ? "outline" : "default"}>
                      {src.status}
                    </Badge>
                    <span>v{src.version}</span>
                  </div>
                  {src.errorMessage && <p className="mt-1 text-destructive">{src.errorMessage}</p>}
                </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await fetch(`/api/rag/knowledge/${src.id}/reprocess`, { method: "POST" });
                      refresh();
                    }}
                  >
                    <RefreshCw className="mr-1 h-3 w-3" /> Reprocess
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await fetch(`/api/rag/knowledge/${src.id}`, { method: "DELETE" });
                      refresh();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
