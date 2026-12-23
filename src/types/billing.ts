export type BillingStatus = "pending" | "ongoing" | "completed" | "delivered" | "returned";

export const BILLING_STATUS_OPTIONS: { value: BillingStatus; label: string; color: string; bgColor: string; dotColor: string }[] = [
  { value: "pending", label: "Pending", color: "text-amber-700", bgColor: "bg-amber-50 border-amber-200", dotColor: "bg-amber-500" },
  { value: "ongoing", label: "Ongoing", color: "text-blue-700", bgColor: "bg-blue-50 border-blue-200", dotColor: "bg-blue-500" },
  { value: "completed", label: "Completed", color: "text-green-700", bgColor: "bg-green-50 border-green-200", dotColor: "bg-green-500" },
  { value: "delivered", label: "Delivered", color: "text-violet-700", bgColor: "bg-violet-50 border-violet-200", dotColor: "bg-violet-500" },
  { value: "returned", label: "Returned", color: "text-red-700", bgColor: "bg-red-50 border-red-200", dotColor: "bg-red-500" },
];

export function getStatusConfig(status: BillingStatus) {
  return BILLING_STATUS_OPTIONS.find((o) => o.value === status) || BILLING_STATUS_OPTIONS[0];
}

/** Label for a status value, tolerating legacy/unknown values (e.g. "pending") */
export function statusLabel(status: BillingStatus | string | undefined): string {
  return getStatusConfig((status || "pending") as BillingStatus).label;
}

/** Get totalAmount — the original fixed bill amount */
export function getTotal(r: BillingRecord): number {
  // totalAmount is set at creation and never changes. 
  // If missing/zero (old records), fall back to advance + current balance.
  if (r.totalAmount && r.totalAmount > 0) return r.totalAmount;
  return Number(r.advance || 0) + Number(r.balance || 0);
}

/** Amount actually paid = advance minus any returned amount */
export function getPaid(r: BillingRecord): number {
  const advance = Number(r.advance || 0);
  const returned = Number(r.returnedAmount || 0);
  return Math.max(advance - returned, 0);
}

/** Effective advance after returns */
export function getEffectiveAdvance(r: BillingRecord): number {
  return Number(r.advance || 0) - Number(r.returnedAmount || 0);
}

export interface BillingRecord {
  id: string;
  billingName: string;
  product: string;
  category: string;
  imeiNumber: string;
  description: string;
  customerName: string;
  customerNumber: string;
  advance: number;
  balance: number;
  totalAmount: number;
  status: BillingStatus;
  startDate: string;
  deliveryDate: string;
  technician?: string;
  returnedAmount?: number;
  images?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BillingFormData {
  billingName: string;
  product: string;
  category: string;
  imeiNumber: string;
  description: string;
  customerName: string;
  customerNumber: string;
  advance: number;
  balance: number;
  status: BillingStatus;
  startDate: string;
  deliveryDate: string;
  technician?: string;
  returnedAmount?: number;
  images?: string[];
}
