"use client";

import * as React from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NotificationsPage() {
  const [notifications, setNotifications] = React.useState<Array<{ id: string; title: string; message: string; is_read: boolean }>>([]);
  const [announcements, setAnnouncements] = React.useState<Array<{ id: string; title: string; message: string }>>([]);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/notifications");
    const j = await res.json();
    if (!res.ok) {
      setNotice(j?.error?.message || "Notifications unavailable.");
      return;
    }
    setNotifications(j.data?.notifications || []);
    setAnnouncements(j.data?.announcements || []);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Notification Center</h1>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={async () => {
              await fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ markAllRead: true })
              });
              load();
            }}
          >
            Mark all as read
          </Button>
        </div>

        {notice && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
            {notice}
          </div>
        )}

        {announcements.length > 0 && (
          <Card className="border-cyan-500/30">
            <CardHeader>
              <CardTitle className="text-base">System Announcements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {announcements.map((a) => (
                <div key={a.id} className="rounded border border-border p-3 text-xs">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-muted-foreground">{a.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your Notifications</CardTitle>
            <CardDescription>Account, usage, and system updates.</CardDescription>
          </CardHeader>
          <CardContent>
            {notifications.length === 0 ? (
              <p className="text-xs text-muted-foreground">No notifications yet.</p>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div key={n.id} className="rounded border border-border p-3 text-xs">
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-muted-foreground">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
