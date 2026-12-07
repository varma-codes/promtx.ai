"use client";

import * as React from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

export default function SupportPage() {
  const [subject, setSubject] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const res = await fetch("/api/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, category: "general", message })
    });
    const j = await res.json();
    if (!res.ok) {
      setStatus(j?.error?.message || "Could not submit support request.");
      return;
    }
    setSubject("");
    setMessage("");
    setStatus("Support request submitted.");
  }

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Help &amp; Support</h1>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submit a Support Request</CardTitle>
            <CardDescription>Report a technical issue or share product feedback.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitTicket} className="space-y-4">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (min 3 characters)..."
              />
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue or feedback (min 10 characters)..."
              />
              {status && <p className="text-xs text-emerald-700">{status}</p>}
              <Button type="submit">Submit Support Request</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
