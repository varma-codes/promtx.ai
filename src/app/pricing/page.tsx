"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { CENTRALIZED_PLANS, getPlanAmount, type BillingFrequency } from "@/config/plans";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function PricingPage() {
  const [frequency, setFrequency] = React.useState<BillingFrequency>("monthly");
  const [currency, setCurrency] = React.useState<"INR" | "USD">("INR");
  const [notice, setNotice] = React.useState<string | null>(null);

  async function startCheckout(planId: "pro" | "premium") {
    setNotice(null);
    const provider = currency === "INR" ? "razorpay" : "stripe";
    const res = await fetch("/api/subscriptions/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, billingFrequency: frequency, provider })
    });
    const j = await res.json();
    if (!res.ok) {
      setNotice(j?.error?.message || "Checkout unavailable.");
      return;
    }
    if (j.data?.checkoutUrl) {
      window.location.href = j.data.checkoutUrl;
    } else {
      setNotice(`Order ${j.data?.orderId} created (${j.data?.currency} ${j.data?.amount}).`);
    }
  }

  return (
    <div className="container space-y-8 py-12">
      <div className="space-y-3 text-center">
        <Badge variant="secondary">Transparent SaaS Pricing</Badge>
        <h1 className="text-4xl font-bold tracking-tight">Choose Your PromptX AI Plan</h1>
        <p className="mx-auto max-w-2xl text-sm text-muted-foreground">
          Centralized plan allowances enforced on every AI endpoint. Switch between INR (Razorpay)
          and USD (Stripe), monthly or yearly billing.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <div className="flex rounded-full bg-secondary p-1 text-xs">
            <button
              type="button"
              onClick={() => setFrequency("monthly")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${frequency === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setFrequency("yearly")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${frequency === "yearly" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Yearly
            </button>
          </div>
          <div className="flex rounded-full bg-secondary p-1 text-xs">
            <button
              type="button"
              onClick={() => setCurrency("INR")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${currency === "INR" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              INR (₹)
            </button>
            <button
              type="button"
              onClick={() => setCurrency("USD")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${currency === "USD" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              USD ($)
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div className="mx-auto max-w-xl rounded-lg border border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
          {notice}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {CENTRALIZED_PLANS.map((plan) => {
          const amount = getPlanAmount(plan, currency, frequency);
          const symbol = currency === "INR" ? "₹" : "$";
          return (
            <Card key={plan.id} className={plan.id === "pro" ? "border-2 border-primary bg-muted" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {plan.id === "pro" && <Badge className="bg-red-50 text-brand">Recommended</Badge>}
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <p className="pt-3 text-3xl font-bold">
                  {symbol}
                  {amount}
                  <span className="text-xs font-normal text-muted-foreground">
                    /{frequency === "yearly" ? "year" : "month"}
                  </span>
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-xs text-muted-foreground">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {plan.id !== "free" && (
                  <Button
                    type="button"
                    variant={plan.id === "pro" ? "brand" : "default"}
                    className="w-full"
                    onClick={() => startCheckout(plan.id as "pro" | "premium")}
                  >
                    Upgrade to {plan.name}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
