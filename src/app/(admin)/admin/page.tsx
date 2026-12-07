"use client";

import * as React from "react";
import { Activity, Database, ShieldAlert, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RAGAdminPanel } from "@/components/admin/rag-admin-panel";

type AdminTab = "overview" | "users" | "providers" | "rag" | "health" | "audit";

export default function AdminPage() {
  const [tab, setTab] = React.useState<AdminTab>("overview");
  const [overview, setOverview] = React.useState<Record<string, unknown> | null>(null);
  const [health, setHealth] = React.useState<Record<string, unknown> | null>(null);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [annTitle, setAnnTitle] = React.useState("");
  const [annMessage, setAnnMessage] = React.useState("");
  const [annStatus, setAnnStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/dashboard/overview")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) {
          setAuthError(j?.error?.message || "Administrator access required.");
          return;
        }
        setOverview(j.data);
      })
      .catch(() => setAuthError("Could not verify admin session."));

    fetch("/api/admin/system/health")
      .then(async (r) => {
        if (r.ok) {
          const j = await r.json();
          setHealth(j.data);
        }
      })
      .catch(() => {});
  }, []);

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setAnnStatus(null);
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: annTitle, message: annMessage, targetAudience: "all" })
    });
    const j = await res.json();
    setAnnStatus(res.ok ? "Announcement published." : j?.error?.message || "Failed.");
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="secondary">Role-Protected Admin Panel</Badge>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">PromptX AI Admin Console</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["overview", "users", "providers", "rag", "health", "audit"] as AdminTab[]).map((t) => (
            <Button
              key={t}
              type="button"
              size="sm"
              variant={tab === t ? "default" : "outline"}
              onClick={() => setTab(t)}
            >
              {t.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      {authError && (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <ShieldAlert className="h-4 w-4" /> Access Restricted
            </CardTitle>
            <CardDescription>{authError}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!authError && tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-brand" /> RAG Sources / Chunks
                </CardDescription>
                <CardTitle className="text-2xl">
                  {String((overview?.rag as Record<string, number> | undefined)?.totalDocuments ?? 0)} /{" "}
                  {String((overview?.rag as Record<string, number> | undefined)?.totalChunks ?? 0)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-foreground" /> API &amp; DB Status
                </CardDescription>
                <CardTitle className="text-2xl">
                  {String(health?.apiStatus || "checking")} / {String(health?.database || "checking")}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-blue-400" /> Seed Templates
                </CardDescription>
                <CardTitle className="text-2xl">
                  {String((overview?.templates as Record<string, number> | undefined)?.seedCount ?? 0)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publish System Announcement</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={publishAnnouncement} className="space-y-3">
                <Input
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title..."
                />
                <Input
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Announcement message..."
                />
                {annStatus && <p className="text-xs text-emerald-700">{annStatus}</p>}
                <Button type="submit" size="sm">
                  Publish Announcement
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {!authError && tab === "rag" && <RAGAdminPanel />}

      {!authError && tab === "providers" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI Provider Configuration Status</CardTitle>
            <CardDescription>Server-side keys are never displayed in the browser.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {((overview?.providers as Array<Record<string, unknown>>) || []).map((p) => (
              <div key={String(p.id)} className="rounded-lg border border-border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{String(p.name)}</span>
                  <Badge variant={p.configured ? "default" : "outline"}>
                    {p.configured ? "Configured" : "Not Configured"}
                  </Badge>
                </div>
                <p className="mt-1 text-muted-foreground">Model: {String(p.model)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {!authError && tab === "health" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Health Checks</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="rounded bg-muted/30 p-3 text-xs">
              {JSON.stringify(health, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
