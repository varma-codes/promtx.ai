"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Image as ImageIcon, Mic, Scale, Sparkles, Wrench } from "lucide-react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface OverviewPayload {
  user?: { email?: string; role?: string };
  stats?: {
    totalPromptsGenerated: number;
    totalPromptsEnhanced: number;
    savedPrompts: number;
    favoritePrompts: number;
    remainingMonthlyUsage: number;
    monthlyLimit: number;
    currentPlan: string;
  };
  recentPrompts?: Array<{
    id: string;
    title?: string;
    original_prompt: string;
    platform_id: string;
    category_id: string;
    quality_score?: number;
    created_at: string;
  }>;
}

const QUICK_ACTIONS = [
  { href: "/enhance", label: "Enhance a Prompt", icon: Sparkles },
  { href: "/image-to-prompt", label: "Generate from Image", icon: ImageIcon },
  { href: "/voice-to-prompt", label: "Generate from Voice", icon: Mic },
  { href: "/library", label: "Browse Prompt Library", icon: BookOpen },
  { href: "/compare", label: "Compare Prompts", icon: Scale },
  { href: "/builder", label: "Custom Prompt Builder", icon: Wrench }
];

export default function DashboardPage() {
  const [data, setData] = React.useState<OverviewPayload | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/dashboard/overview")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setNotice(json?.error?.message || "Sign in with Supabase configured to view live stats.");
          return;
        }
        setData(json.data);
      })
      .catch(() => setNotice("Could not reach dashboard overview API."));
  }, []);

  const stats = data?.stats;

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <Card className="border-cyan-500/30 bg-gradient-to-r from-card via-card to-cyan-950/20">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Badge variant="secondary">{stats?.currentPlan || "Free"} Plan</Badge>
                <CardTitle className="mt-2 text-2xl">
                  Welcome back{data?.user?.email ? `, ${data.user.email.split("@")[0]}` : ""}
                </CardTitle>
                <CardDescription>
                  Launch a prompt workflow or review your recent activity below.
                </CardDescription>
              </div>
              <Button asChild>
                <Link href="/enhance">
                  <Sparkles className="mr-2 h-4 w-4" /> Open Prompt Enhancer
                </Link>
              </Button>
            </div>
          </CardHeader>
        </Card>

        {notice && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
            {notice}
          </div>
        )}

        {stats && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Prompts Generated</CardDescription>
                <CardTitle className="text-2xl">{stats.totalPromptsGenerated}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Saved / Favorite Prompts</CardDescription>
                <CardTitle className="text-2xl">
                  {stats.savedPrompts} / {stats.favoritePrompts}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Remaining Monthly Usage</CardDescription>
                <CardTitle className="text-2xl">
                  {stats.remainingMonthlyUsage} / {stats.monthlyLimit}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        )}

        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Quick Actions</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_ACTIONS.map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.href}
                  href={act.href}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-cyan-500/40"
                >
                  <Icon className="h-5 w-5 text-cyan-400" />
                  <span className="text-sm font-medium">{act.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {data?.recentPrompts && data.recentPrompts.length > 0 ? (
              <div className="space-y-2">
                {data.recentPrompts.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3 text-xs"
                  >
                    <span className="truncate font-medium">
                      {p.title || p.original_prompt.slice(0, 70)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline">{p.platform_id}</Badge>
                      {p.quality_score !== undefined && p.quality_score !== null && (
                        <Badge variant="default">{p.quality_score}/100</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No recent prompt activity yet. Start in the AI Prompt Enhancer to see your history here.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
