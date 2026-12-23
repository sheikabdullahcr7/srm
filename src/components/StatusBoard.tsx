"use client";

import { useEffect, useState } from "react";
import { getAllBillings, updateBilling, deleteBilling } from "@/lib/billing-service";
import { printBill } from "@/components/PrintableBill";
import { useAuth } from "@/lib/auth-context";
import {
  BillingRecord,
  BillingStatus,
  BILLING_STATUS_OPTIONS,
  getStatusConfig,
  statusLabel,
  getTotal,
  getPaid,
} from "@/types/billing";
import { formatDay, todayISO } from "@/lib/date";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  Modal,
  SearchField,
  StatTile,
} from "@/components/ui";

/* ── Status transition chip pair ─────────────────────────── */
function Transition({ from, to }: { from: BillingStatus; to: BillingStatus }) {
  const fromCfg = getStatusConfig(from);
  const toCfg = getStatusConfig(to);
  return (
    <div className="flex items-center gap-2">
      <Badge label={fromCfg.label} dotClassName={fromCfg.dotColor} className={`${fromCfg.bgColor} ${fromCfg.color}`} />
      <svg className="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
      </svg>
      <Badge label={toCfg.label} dotClassName={toCfg.dotColor} className={`${toCfg.bgColor} ${toCfg.color}`} />
    </div>
  );
}

/* ── Balance / payment modal ─────────────────────────────── */
function BalanceUpdateModal({
  record,
  targetStatus,
  onConfirm,
  onCancel,
  loading,
}: {
  record: BillingRecord;
  targetStatus: BillingStatus;
  onConfirm: (balance: number, deliveryDate?: string) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const targetCfg = getStatusConfig(targetStatus);

  const totalAmount = getTotal(record);
  const currentBalance = Number(record.balance || 0);

  // Auto-set balance to 0 when completing, delivering or returning
  const defaultBalance =
    targetStatus === "completed" || targetStatus === "delivered" || targetStatus === "returned"
      ? 0
      : currentBalance;
  const [balance, setBalance] = useState(defaultBalance);
  const [customInput, setCustomInput] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(record.deliveryDate || todayISO());

  const paidAmount = totalAmount - balance;
  const paidPercent = totalAmount > 0 ? Math.min(100, Math.max(0, (paidAmount / totalAmount) * 100)) : 0;
  const isCompleted = balance === 0;

  const halfAmount = Math.round(currentBalance / 2);
  const quickAmounts = [
    { label: `₹${halfAmount.toLocaleString("en-IN")}`, value: Math.max(0, currentBalance - halfAmount), desc: "Pay half" },
    {
      label: `₹${Math.min(1000, currentBalance).toLocaleString("en-IN")}`,
      value: Math.max(0, currentBalance - Math.min(1000, currentBalance)),
      desc: "Pay ₹1,000",
    },
    { label: "₹0", value: 0, desc: "Fully paid" },
  ].filter((q) => q.value < currentBalance && q.value >= 0 && q.value !== currentBalance);

  const applyCustomAmount = (val: string) => {
    const num = Number(val);
    setCustomInput(val);
    if (!isNaN(num) && num >= 0 && num <= currentBalance) {
      setBalance(currentBalance - num);
    }
  };

  return (
    <Modal
      title="Update payment"
      subtitle={`${record.billingName || "—"} · ${record.customerName || "—"}`}
      onClose={onCancel}
      headerRight={<Badge label={targetCfg.label} dotClassName={targetCfg.dotColor} className={`${targetCfg.bgColor} ${targetCfg.color}`} />}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading} className="flex-1">
            Cancel
          </Button>
          <Button
            variant={targetStatus === "returned" ? "danger" : targetStatus === "completed" || targetStatus === "delivered" ? "success" : "primary"}
            onClick={() => {
              if (targetStatus === "completed" || targetStatus === "delivered" || targetStatus === "returned") {
                onConfirm(balance, deliveryDate);
              } else {
                onConfirm(balance);
              }
            }}
            disabled={loading}
            className="flex-1"
          >
            {loading ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <>
                <span className={`h-1.5 w-1.5 rounded-full ${targetCfg.dotColor}`} />
                {isCompleted ? "Mark complete" : "Update & confirm"}
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <Transition from={record.status || "pending"} to={targetStatus} />
        </div>

        {/* Payment progress */}
        <div>
          <div className="mb-2 flex items-center justify-between text-[12px]">
            <span className="font-medium text-slate-600">₹{paidAmount.toLocaleString("en-IN")} paid</span>
            <span className="font-medium text-slate-600">₹{balance.toLocaleString("en-IN")} remaining</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${
                isCompleted ? "bg-emerald-500" : paidPercent > 50 ? "bg-indigo-500" : "bg-amber-400"
              }`}
              style={{ width: `${paidPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Total ₹{totalAmount.toLocaleString("en-IN")}</span>
            <span className="font-semibold text-slate-500">{Math.round(paidPercent)}% paid</span>
          </div>
        </div>

        {currentBalance > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quick pay</p>
            <div className="grid grid-cols-3 gap-2">
              {quickAmounts.map((q) => (
                <button
                  key={q.desc}
                  type="button"
                  onClick={() => {
                    setBalance(q.value);
                    setCustomInput("");
                  }}
                  className={`rounded-xl border px-2 py-2.5 text-center transition ${
                    balance === q.value
                      ? "border-indigo-400 bg-indigo-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span className="block text-[13px] font-semibold text-slate-900">{q.label}</span>
                  <span className="mt-0.5 block text-[10.5px] text-slate-500">{q.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="field-label" htmlFor="payment-amount">
            Or enter the amount received
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">₹</span>
            <input
              id="payment-amount"
              type="number"
              value={customInput}
              onChange={(e) => applyCustomAmount(e.target.value)}
              placeholder="0"
              min="0"
              max={currentBalance}
              step="1"
              className="input-field pl-8"
            />
          </div>
        </div>

        {(targetStatus === "completed" || targetStatus === "delivered" || targetStatus === "returned") && (
          <div>
            <label className="field-label" htmlFor="delivery-date">
              {targetStatus === "returned" ? "Return date" : "Delivery date"}
            </label>
            <input
              id="delivery-date"
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="input-field"
            />
          </div>
        )}

        <div
          className={`flex items-center justify-between rounded-xl border p-4 ${
            isCompleted ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
          }`}
        >
          <div>
            <p className={`text-[13px] font-semibold ${isCompleted ? "text-emerald-700" : "text-amber-700"}`}>
              Remaining balance
            </p>
            {customInput && Number(customInput) > 0 && (
              <p className="mt-0.5 text-[11px] text-slate-500">
                Receiving ₹{Number(customInput).toLocaleString("en-IN")} now
              </p>
            )}
          </div>
          <span className={`text-xl font-semibold tracking-tight ${isCompleted ? "text-emerald-700" : "text-amber-700"}`}>
            ₹{balance.toLocaleString("en-IN")}
          </span>
        </div>
      </div>
    </Modal>
  );
}

/* ── Return / refund modal ───────────────────────────────── */
function ReturnModal({
  record,
  onConfirm,
  onCancel,
  loading,
}: {
  record: BillingRecord;
  onConfirm: (returnedAmount: number, deliveryDate?: string) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const advance = Number(record.advance || 0);
  const balance = Number(record.balance || 0);
  const totalAmount = getTotal(record);
  const existingReturned = Number(record.returnedAmount || 0);
  const totalPaid = totalAmount - balance;
  const maxReturn = totalPaid + existingReturned;

  const [refundAmount, setRefundAmount] = useState(totalPaid);
  const [customInput, setCustomInput] = useState(totalPaid.toString());
  const [deliveryDate, setDeliveryDate] = useState(record.deliveryDate || todayISO());

  const effectiveAdvance = Math.max(advance - refundAmount, 0);
  const effectivePaid = totalPaid - refundAmount;

  const quickAmounts = [
    { label: `₹${totalPaid.toLocaleString("en-IN")}`, value: totalPaid, desc: "Full amount" },
    { label: `₹${Math.round(totalPaid / 2).toLocaleString("en-IN")}`, value: Math.round(totalPaid / 2), desc: "Half amount" },
    { label: `₹${Math.min(1000, totalPaid).toLocaleString("en-IN")}`, value: Math.min(1000, totalPaid), desc: "₹1,000" },
  ].filter((q) => q.value > 0 && q.value <= totalPaid);

  const applyCustomAmount = (val: string) => {
    setCustomInput(val);
    const num = Number(val);
    if (!isNaN(num) && num >= 0 && num <= maxReturn) {
      setRefundAmount(num);
    }
  };

  return (
    <Modal
      title="Return & refund"
      subtitle={`${record.billingName || "—"} · ${record.customerName || "—"}`}
      onClose={onCancel}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading} className="flex-1">
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => onConfirm(refundAmount, deliveryDate)}
            disabled={loading || refundAmount < 0}
            className="flex-1"
          >
            {loading ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              "Confirm return"
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <Transition from={record.status || "pending"} to="returned" />
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Total</p>
            <p className="text-[13.5px] font-semibold text-slate-900">₹{totalAmount.toLocaleString("en-IN")}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Advance</p>
            <p className="text-[13.5px] font-semibold text-indigo-600">₹{advance.toLocaleString("en-IN")}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Balance</p>
            <p className="text-[13.5px] font-semibold text-amber-600">₹{balance.toLocaleString("en-IN")}</p>
          </div>
        </div>

        {quickAmounts.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Quick refund</p>
            <div className="grid grid-cols-3 gap-2">
              {quickAmounts.map((q) => (
                <button
                  key={q.desc}
                  type="button"
                  onClick={() => {
                    setRefundAmount(q.value);
                    setCustomInput(q.value.toString());
                  }}
                  className={`rounded-xl border px-2 py-2.5 text-center transition ${
                    refundAmount === q.value
                      ? "border-red-400 bg-red-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span className="block text-[13px] font-semibold text-slate-900">{q.label}</span>
                  <span className="mt-0.5 block text-[10.5px] text-slate-500">{q.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="field-label" htmlFor="refund-amount">
            Refund amount <span className="font-normal text-slate-400">(max ₹{maxReturn.toLocaleString("en-IN")})</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">₹</span>
            <input
              id="refund-amount"
              type="number"
              value={customInput}
              onChange={(e) => applyCustomAmount(e.target.value)}
              placeholder="0"
              min="0"
              max={maxReturn}
              step="1"
              className="input-field pl-8"
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="return-date">
            Return date
          </label>
          <input
            id="return-date"
            type="date"
            value={deliveryDate}
            onChange={(e) => setDeliveryDate(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-red-700">Refund amount</span>
            <span className="text-xl font-semibold tracking-tight text-red-700">
              ₹{refundAmount.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[11px] text-red-600/80">
            <span>Paid: ₹{totalPaid.toLocaleString("en-IN")} → ₹{effectivePaid.toLocaleString("en-IN")}</span>
            <span>Advance: ₹{advance.toLocaleString("en-IN")} → ₹{effectiveAdvance.toLocaleString("en-IN")}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ── Status card ─────────────────────────────────────────── */
function StatusCard({
  record,
  onStatusChange,
  onDelete,
  isUpdating,
  isAdmin,
}: {
  record: BillingRecord;
  onStatusChange: (id: string, status: BillingStatus) => void;
  onDelete: (id: string) => void;
  isUpdating: boolean;
  isAdmin: boolean;
}) {
  const statusCfg = getStatusConfig(record.status || "pending");
  const otherStatuses = BILLING_STATUS_OPTIONS.filter((o) => o.value !== (record.status || "pending"));
  const refunded = Number(record.returnedAmount || 0);
  const balance = Number(record.balance || 0);

  return (
    <article className="app-card flex flex-col p-4 transition hover:shadow-md">
      {/* Bill + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-[13.5px] font-semibold tracking-tight text-indigo-600">
            {record.billingName || "—"}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">{formatDay(record.createdAt)}</p>
        </div>
        <Badge label={statusLabel(record.status)} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />
      </div>

      {/* Product */}
      <div className="mt-3">
        <p className="truncate text-[13.5px] font-semibold text-slate-900">{record.product || "—"}</p>
        <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-slate-500">
          {record.description || "No description"}
        </p>
        {record.category === "Mobile" && record.imeiNumber && (
          <p className="mt-1 truncate font-mono text-[10.5px] text-slate-400">IMEI {record.imeiNumber}</p>
        )}
      </div>

      {/* Customer */}
      <div className="mt-3 flex items-center justify-between gap-2 text-[12px]">
        <span className="truncate font-medium text-slate-700">{record.customerName || "—"}</span>
        <span className="shrink-0 text-slate-400">{record.customerNumber || ""}</span>
      </div>

      {/* Dates */}
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-slate-400">
        {record.startDate && <span>Start {formatDay(record.startDate)}</span>}
        {record.deliveryDate && <span className="font-medium text-emerald-600">Delivered {formatDay(record.deliveryDate)}</span>}
      </div>

      {/* Amounts */}
      <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-3">
        <div>
          <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Total</p>
          <p className="text-[15px] font-semibold text-slate-900">₹{getTotal(record).toLocaleString("en-IN")}</p>
        </div>
        <div className="text-right">
          {record.status === "returned" || balance <= 0 ? (
            <>
              <p className="text-[10.5px] uppercase tracking-wider text-emerald-500">Paid</p>
              <p className="text-[15px] font-semibold text-emerald-600">₹{getPaid(record).toLocaleString("en-IN")}</p>
            </>
          ) : (
            <>
              <p className="text-[10.5px] uppercase tracking-wider text-amber-500">Pending</p>
              <p className="text-[15px] font-semibold text-amber-600">₹{balance.toLocaleString("en-IN")}</p>
            </>
          )}
        </div>
      </div>

      {refunded > 0 && (
        <p className="mt-2 inline-flex items-center gap-1.5 self-start rounded-lg bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-600">
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
          Refunded ₹{refunded.toLocaleString("en-IN")}
        </p>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
        {record.status === "completed" && balance > 0 && (
          <Button variant="successSoft" disabled={isUpdating} onClick={() => onStatusChange(record.id, "completed")} className="!px-2.5 !py-1.5 !text-[11.5px]">
            Pay balance
          </Button>
        )}
        {otherStatuses.map((opt) => (
          <button
            key={opt.value}
            type="button"
            disabled={isUpdating}
            onClick={() => onStatusChange(record.id, opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition disabled:opacity-50 ${opt.bgColor} ${opt.color}`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${opt.dotColor}`} />
            {statusLabel(opt.value) === "Delivered" ? "Deliver" : opt.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => printBill(record)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-indigo-600 transition hover:bg-indigo-100"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Print
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onDelete(record.id)}
            title="Delete bill"
            aria-label="Delete bill"
            className="ml-auto inline-flex items-center justify-center rounded-lg bg-red-50 px-2.5 py-1.5 text-red-600 transition hover:bg-red-100"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>
    </article>
  );
}

/* ── Board ───────────────────────────────────────────────── */
export default function StatusBoard() {
  const { isAdmin } = useAuth();
  const [records, setRecords] = useState<BillingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<BillingStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [modalRecord, setModalRecord] = useState<BillingRecord | null>(null);
  const [modalTargetStatus, setModalTargetStatus] = useState<BillingStatus>("pending");
  const [returnModalRecord, setReturnModalRecord] = useState<BillingRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      try {
        const data = await getAllBillings();
        if (cancelled) return;
        setRecords(data);
        setLoadError(null);
      } catch (error) {
        if (cancelled) return;
        console.error("Error fetching records:", error);
        setLoadError("Could not load the status board. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleStatusChange = (id: string, newStatus: BillingStatus) => {
    const record = records.find((r) => r.id === id);
    if (!record) return;
    if (newStatus === "returned") {
      setReturnModalRecord(record);
    } else {
      setModalRecord(record);
      setModalTargetStatus(newStatus);
    }
  };

  const handleReturnConfirm = async (returnedAmount: number, deliveryDate?: string) => {
    if (!returnModalRecord) return;
    setUpdatingId(returnModalRecord.id);
    try {
      const newReturnedAmount = Number(returnModalRecord.returnedAmount || 0) + returnedAmount;
      await updateBilling(returnModalRecord.id, {
        status: "returned" as BillingStatus,
        returnedAmount: newReturnedAmount,
        ...(deliveryDate ? { deliveryDate } : {}),
      });
      setRecords((prev) =>
        prev.map((r) =>
          r.id === returnModalRecord.id
            ? {
                ...r,
                status: "returned" as BillingStatus,
                returnedAmount: newReturnedAmount,
                deliveryDate: deliveryDate || r.deliveryDate,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
    } catch (error) {
      console.error("Error processing return:", error);
      alert("Failed to process return.");
    } finally {
      setUpdatingId(null);
      setReturnModalRecord(null);
    }
  };

  const handleModalConfirm = async (newBalance: number, deliveryDate?: string) => {
    if (!modalRecord) return;
    setUpdatingId(modalRecord.id);
    try {
      // Number(...) guards records saved before these fields existed: without it
      // `undefined + amount` wrote NaN straight into Firestore.
      const paymentAmount = Math.max(0, Number(modalRecord.balance || 0) - newBalance);
      const newAdvance = Number(modalRecord.advance || 0) + paymentAmount;
      // "Delivered" is the deliver action, so it stamps the delivery date too
      const isDeliverMove = modalTargetStatus === "completed" || modalTargetStatus === "delivered";

      await updateBilling(modalRecord.id, {
        status: modalTargetStatus,
        balance: newBalance,
        advance: newAdvance,
        ...(isDeliverMove && deliveryDate ? { deliveryDate } : {}),
      });
      setRecords((prev) =>
        prev.map((r) =>
          r.id === modalRecord.id
            ? {
                ...r,
                status: modalTargetStatus,
                balance: newBalance,
                advance: newAdvance,
                deliveryDate: deliveryDate || r.deliveryDate,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Failed to update status.");
    } finally {
      setUpdatingId(null);
      setModalRecord(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this bill?")) return;
    try {
      await deleteBilling(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (error) {
      console.error("Error deleting record:", error);
      alert("Failed to delete bill.");
    }
  };

  // Search + status filter + sort. Counts use `searchFiltered` (search only),
  // so they stay stable while a status filter is applied.
  const term = searchTerm.trim().toLowerCase();
  const searchFiltered = records.filter(
    (r) =>
      !term ||
      (r.billingName || "").toLowerCase().includes(term) ||
      (r.customerName || "").toLowerCase().includes(term) ||
      (r.customerNumber || "").toLowerCase().includes(term) ||
      (r.product || "").toLowerCase().includes(term)
  );
  const matchesStatus = (r: BillingRecord) => !selectedStatus || (r.status || "pending") === selectedStatus;
  const filtered = searchFiltered
    .filter(matchesStatus)
    .slice()
    .sort((a, b) => {
      const cmp = (a.createdAt || "").localeCompare(b.createdAt || "");
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="space-y-5">
      {loadError && (
        <ErrorBanner
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setReloadKey((key) => key + 1);
          }}
        />
      )}

      {modalRecord && (
        <BalanceUpdateModal
          record={modalRecord}
          targetStatus={modalTargetStatus}
          onConfirm={handleModalConfirm}
          onCancel={() => setModalRecord(null)}
          loading={updatingId === modalRecord.id}
        />
      )}

      {returnModalRecord && (
        <ReturnModal
          record={returnModalRecord}
          onConfirm={handleReturnConfirm}
          onCancel={() => setReturnModalRecord(null)}
          loading={updatingId === returnModalRecord.id}
        />
      )}

      {loading ? (
        <LoadingBlock label="Loading status board…" />
      ) : (
        <>
          {/* Status tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {BILLING_STATUS_OPTIONS.map((opt) => (
              <StatTile
                key={opt.value}
                label={opt.label}
                count={searchFiltered.filter((r) => (r.status || "pending") === opt.value).length}
                dotClassName={opt.dotColor}
                active={selectedStatus === opt.value}
                onClick={() => setSelectedStatus(selectedStatus === opt.value ? null : opt.value)}
              />
            ))}
          </div>

          {/* Toolbar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search bill, customer, phone or product…"
              className="sm:max-w-md sm:flex-1"
            />
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setSortDir(sortDir === "desc" ? "asc" : "desc")}
                title="Toggle sort order"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sortDir === "desc" ? "M19 14l-7 7m0 0l-7-7m7 7V3" : "M5 10l7-7m0 0l7 7m-7-7v18"} />
                </svg>
                {sortDir === "desc" ? "Newest" : "Oldest"}
              </Button>
              <span className="ml-auto whitespace-nowrap text-[12.5px] font-medium text-slate-500 sm:ml-0">
                {filtered.length} bill{filtered.length !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No bills found"
              description={
                selectedStatus
                  ? `No ${getStatusConfig(selectedStatus).label.toLowerCase()} bills right now.`
                  : searchTerm
                  ? "Try a different search term."
                  : "Create your first bill to get started."
              }
              icon={
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((record) => (
                <StatusCard
                  key={record.id}
                  record={record}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  isUpdating={updatingId === record.id}
                  isAdmin={isAdmin}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
