"use client";

import * as React from "react";
import { Folder, FolderPlus, Heart, Tag, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface FolderItem {
  id: string;
  name: string;
}

export default function OrganizePage() {
  const { t } = useLanguage();
  const [folders, setFolders] = React.useState<FolderItem[]>([]);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [statusError, setStatusError] = React.useState<string | null>(null);

  const loadFolders = React.useCallback(async () => {
    try {
      const res = await fetch("/api/folders");
      const payload = await res.json();
      if (!res.ok) {
        setStatusError(payload?.error?.message || "Sign in with Supabase configured to organize folders.");
        return;
      }
      setFolders(payload.items || []);
    } catch {
      setStatusError("Could not load folders.");
    }
  }, []);

  React.useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  async function createFolder() {
    if (!newFolderName.trim()) return;
    setStatusError(null);
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newFolderName.trim() })
    });
    const payload = await res.json();
    if (!res.ok) {
      setStatusError(payload?.error?.message || "Could not create folder.");
      return;
    }
    setNewFolderName("");
    loadFolders();
  }

  async function deleteFolder(id: string) {
    if (!window.confirm("Delete this folder? Saved prompts inside will be preserved as unfiled.")) {
      return;
    }
    await fetch(`/api/folders/${id}`, { method: "DELETE" });
    loadFolders();
  }

  return (
    <div className="container space-y-6 py-10">
      <div className="space-y-1">
        <Badge variant="secondary">Organization</Badge>
        <h1 className="text-3xl font-bold tracking-tight">{t.organize.title}</h1>
        <p className="text-sm text-muted-foreground">{t.organize.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Folders &amp; Collections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New folder name..."
              />
              <Button type="button" size="icon" onClick={createFolder} aria-label={t.organize.createFolder}>
                <FolderPlus className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex items-center gap-2 rounded-md bg-muted/40 px-2.5 py-2">
                <Heart className="h-4 w-4 text-pink-400" />
                <span>{t.organize.favorites}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-secondary px-2.5 py-2">
                <Tag className="h-4 w-4 text-brand" />
                <span>Tags (managed per prompt)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {folders.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-2">
                    <Folder className="h-3.5 w-3.5 text-blue-400" />
                    {f.name}
                  </span>
                  <button type="button" onClick={() => deleteFolder(f.id)} aria-label="Delete folder">
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Folder &amp; Tag Integrity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            {statusError && (
              <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
                {statusError}
              </div>
            )}
            <p>
              Deleting a folder safely unlinks prompts (<code className="rounded bg-secondary px-1 py-0.5 text-foreground">ON DELETE SET NULL</code>) so your saved prompts are never lost.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
