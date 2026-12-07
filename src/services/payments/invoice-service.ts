import type { PlanId } from "@/config/plans";

export interface VerifiedInvoiceData {
  invoiceNumber: string;
  userId: string;
  transactionId: string;
  planId: PlanId;
  billingPeriod: string;
  amount: number;
  currency: "INR" | "USD";
  status: "paid";
  issuedAt: string;
}

export function buildVerifiedInvoice(params: {
  userId: string;
  transactionId: string;
  planId: PlanId;
  billingPeriod: string;
  amount: number;
  currency: "INR" | "USD";
}): VerifiedInvoiceData {
  if (params.amount <= 0 || !params.transactionId) {
    throw new Error("Cannot issue an invoice without a verified positive transaction.");
  }
  const suffix = params.transactionId.replace(/[^a-zA-Z0-9]/g, "").slice(-8).toUpperCase();
  return {
    invoiceNumber: `PX-INV-${params.billingPeriod.replace("-", "")}-${suffix}`,
    userId: params.userId,
    transactionId: params.transactionId,
    planId: params.planId,
    billingPeriod: params.billingPeriod,
    amount: params.amount,
    currency: params.currency,
    status: "paid",
    issuedAt: new Date().toISOString()
  };
}
