"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AccountSettingsPage() {
  const [displayName, setDisplayName] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);

  async function saveProfile() {
    setMessage(null);
    const res = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName })
    });
    const json = await res.json();
    setMessage(res.ok ? "Profile updated." : json?.error?.message || "Could not update profile.");
  }

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Account &amp; Prompt Settings</h1>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profile Settings</CardTitle>
            <CardDescription>Update your display name or manage language preferences.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display name..."
            />
            {message && <p className="text-xs text-emerald-700">{message}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={saveProfile}>
                Save Profile
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/settings/language">Language &amp; Translation Settings</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
