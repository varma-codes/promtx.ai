"use client";

import * as React from "react";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SubscriptionPlan } from "@/services/subscriptions/subscription-service";

export default function SubscriptionPage() {
  const [plans, setPlans] = React.useState<SubscriptionPlan[]>([]);
  const [currentPlanId, setCurrentPlanId] = React.useState("free");
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/subscriptions/plans")
      .then((r) => r.json())
      .then((j) => setPlans(j.data || []))
      .catch(() => {});
    fetch("/api/subscriptions/current")
      .then((r) => r.json())
      .then((j) => setCurrentPlanId(j.data?.plan?.id || "free"))
      .catch(() => {});
  }, []);

  async function requestCheckout(planId: string) {
    const res = await fetch("/api/subscriptions/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, provider: "razorpay" })
    });
    const j = await res.json();
    setNotice(j?.error?.message || "Checkout initiated.");
  }

  return (
    <div className="container flex flex-col gap-6 py-10 lg:flex-row">
      <DashboardSidebar />
      <div className="flex-1 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Subscription &amp; Plans</h1>
          <p className="text-xs text-muted-foreground">
            Current active plan: <Badge variant="secondary">{currentPlanId.toUpperCase()}</Badge>
          </p>
        </div>

        {notice && (
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
            {notice}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.id} className={plan.id === currentPlanId ? "border-2 border-primary bg-muted" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {plan.id === currentPlanId && <Badge>Current</Badge>}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <p className="pt-2 text-2xl font-bold">
                  ${plan.monthlyPriceUsd}
                  <span className="text-xs font-normal text-muted-foreground">/mo</span>
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {plan.features.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
                {plan.id !== "free" && plan.id !== currentPlanId && (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={() => requestCheckout(plan.id)}
                  >
                    Upgrade to {plan.name}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
