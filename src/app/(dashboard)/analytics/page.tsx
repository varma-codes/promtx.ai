"use client";

import * as React from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AnalyticsData {
  totals: {
    totalPrompts: number;
    promptsThisMonth: number;
    promptsToday: number;
    remainingAllowance: number;
    monthlyLimit: number;
  };
  byPlatform: Record<string, number>;
  byCategory: Record<string, number>;
  byFeature: Record<string, number>;
  dailyTrend: Array<{ date: string; count: number }>;
}

function BreakdownCard({ title, map }: { title: string; map: Record<string, number> }) {
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">No usage recorded yet.</p>
        ) : (
          entries.map(([key, count]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>{key}</span>
                <span>{count}</span>
              </div>
              <div className="h-2 rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.round((count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = React.useState<AnalyticsData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/dashboard/analytics")
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json?.error?.message || "Analytics unavailable.");
          return;
        }
        setData(json.data);
      })
      .catch(() => setError("Network error while loading analytics."));
  }, []);

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Usage &amp; Analytics</h1>
        {error && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
            {error}
          </div>
        )}
        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Prompts</CardDescription>
                  <CardTitle className="text-2xl">{data.totals.totalPrompts}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>This Month</CardDescription>
                  <CardTitle className="text-2xl">{data.totals.promptsThisMonth}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Today</CardDescription>
                  <CardTitle className="text-2xl">{data.totals.promptsToday}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Remaining Quota</CardDescription>
                  <CardTitle className="text-2xl">
                    {data.totals.remainingAllowance} / {data.totals.monthlyLimit}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <BreakdownCard title="By AI Platform" map={data.byPlatform} />
              <BreakdownCard title="By Category" map={data.byCategory} />
              <BreakdownCard title="By Feature" map={data.byFeature} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
