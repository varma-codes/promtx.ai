"use client";

import * as React from "react";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });
    const j = await res.json();
    if (!res.ok) {
      setError(j?.error?.message || "Could not send reset email.");
      return;
    }
    setMessage(j.message || "Reset email dispatched if account exists.");
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email to receive a password reset link."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        {error && <p className="text-xs text-destructive">{error}</p>}
        {message && <p className="text-xs text-emerald-700">{message}</p>}
        <Button type="submit" variant="brand" className="w-full">
          Send Reset Link
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          <Link href="/login" className="hover:text-foreground">
            Back to Sign in
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
