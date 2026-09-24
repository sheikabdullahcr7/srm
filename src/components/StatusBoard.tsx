"use client";

import { useEffect, useState } from "react";
import { getAllBillings, updateBilling, deleteBilling } from "@/lib/billing-service";
import { printBill } from "@/components/PrintableBill";
import { useAuth } from "@/lib/auth-context";
import { BillingRecord, BillingStatus, BILLING_STATUS_OPTIONS, getStatusConfig, getTotal, getPaid } from "@/types/billing";

/* ── Balance Update Modal ──────────────────────────────── */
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
  const currentCfg = getStatusConfig(record.status || "pending");

  const totalAmount = record.totalAmount || record.advance + record.balance;

  // Auto-set balance to 0 when completing or returning
  const defaultBalance = (targetStatus === "completed" || targetStatus === "returned") ? 0 : record.balance;
  const [balance, setBalance] = useState(defaultBalance);
  const [customInput, setCustomInput] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(
    record.deliveryDate || new Date().toISOString().split("T")[0]
  );

  const paidAmount = totalAmount - balance;
  const paidPercent = totalAmount > 0 ? Math.min(100, Math.max(0, (paidAmount / totalAmount) * 100)) : 0;
  const isCompleted = balance === 0;

  // Quick amount options based on remaining balance
  const halfAmount = Math.round(record.balance / 2);
  const quickAmounts = [
    { label: `₹${halfAmount.toLocaleString("en-IN")}`, value: Math.max(0, record.balance - halfAmount), desc: "Pay half" },
    { label: `₹${Math.min(1000, record.balance).toLocaleString("en-IN")}`, value: Math.max(0, record.balance - Math.min(1000, record.balance)), desc: "Pay ₹1,000" },
    { label: "₹0", value: 0, desc: "Fully paid" },
  ].filter((q) => q.value < record.balance && q.value >= 0 && q.value !== record.balance);

  const applyCustomAmount = (val: string) => {
    const num = Number(val);
    setCustomInput(val);
    if (!isNaN(num) && num >= 0 && num <= record.balance) {
      setBalance(record.balance - num);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900">Update Payment</h3>
            <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Status transition */}
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3 mb-5">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${currentCfg.bgColor} ${currentCfg.color}`}>
              <span className={`w-2 h-2 rounded-full ${currentCfg.dotColor}`} />
              {currentCfg.label}
            </span>
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${targetCfg.bgColor} ${targetCfg.color}`}>
              <span className={`w-2 h-2 rounded-full ${targetCfg.dotColor}`} />
              {targetCfg.label}
            </span>
          </div>

          {/* Bill info */}
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-indigo-600">
                {record.billingName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm truncate">{record.billingName}</p>
              <p className="text-xs text-gray-400">{record.customerName} • {record.product}</p>
            </div>
          </div>

          {/* Payment Progress Bar */}
          <div className="mb-5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-gray-500 font-medium">₹{paidAmount.toLocaleString("en-IN")} paid</span>
              <span className="text-gray-500 font-medium">₹{balance.toLocaleString("en-IN")} remaining</span>
            </div>
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  isCompleted ? "bg-green-500" : paidPercent > 50 ? "bg-blue-500" : "bg-amber-400"
                }`}
                style={{ width: `${paidPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[10px] text-gray-400">Total: Rs. {totalAmount.toLocaleString("en-IN")}</span>
              <span className="text-[10px] font-semibold text-gray-500">{Math.round(paidPercent)}% paid</span>
            </div>
          </div>

          {/* Quick Pay Buttons */}
          {record.balance > 0 && (
            <div className="space-y-3 mb-5">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Quick Pay</p>
              <div className="grid grid-cols-3 gap-2">
                {quickAmounts.map((q) => (
                  <button
                    key={q.desc}
                    onClick={() => {
                      setBalance(q.value);
                      setCustomInput("");
                    }}
                    className={`flex flex-col items-center gap-1 px-3 py-3 rounded-xl border-2 text-center transition-all ${
                      balance === q.value
                        ? "border-indigo-500 bg-indigo-50"
                        : "border-gray-200 hover:border-gray-300 bg-gray-50"
                    }`}
                  >
                    <span className="text-sm font-bold text-gray-900">{q.label}</span>
                    <span className="text-[10px] text-gray-500">{q.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Manual Payment Amount Input */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Or enter payment amount
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-semibold">₹</span>
              <input
                type="number"
                value={customInput}
                onChange={(e) => applyCustomAmount(e.target.value)}
                placeholder="Enter amount customer paid"
                min="0"
                max={record.balance}
                step="1"
                className="w-full pl-8 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm"
              />
            </div>
          </div>

          {/* Delivery Date (shown when completing or returning) */}
          {(targetStatus === "completed" || targetStatus === "returned") && (
            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Delivery Date
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm"
              />
            </div>
          )}

          {/* Balance result display */}
          <div className={`rounded-xl p-4 flex justify-between items-center border transition-colors ${
            isCompleted
              ? "bg-green-50 border-green-200"
              : "bg-amber-50 border-amber-200"
          }`}>
            <div>
              <span className={`text-sm font-semibold ${isCompleted ? "text-green-700" : "text-amber-700"}`}>
                Remaining Balance
              </span>
              {customInput && Number(customInput) > 0 && (
                <p className="text-[10px] text-gray-500 mt-0.5">
                  Paying ₹{Number(customInput).toLocaleString("en-IN")} now
                </p>
              )}
            </div>
            <span className={`text-2xl font-bold ${isCompleted ? "text-green-700" : "text-amber-700"}`}>
              ₹{balance.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              if (targetStatus === "completed" || targetStatus === "returned") {
                onConfirm(balance, deliveryDate);
              } else {
                onConfirm(balance);
              }
            }}
            disabled={loading}
            className={`flex-1 py-3 px-4 text-white font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
              targetStatus === "completed"
                ? "bg-green-600 hover:bg-green-700 shadow-green-200"
                : targetStatus === "returned"
                ? "bg-red-600 hover:bg-red-700 shadow-red-200"
                : targetStatus === "ongoing"
                ? "bg-blue-600 hover:bg-blue-700 shadow-blue-200"
                : "bg-amber-500 hover:bg-amber-600 shadow-amber-200"
            }`}
          >
            {loading ? (
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <>
                <span className={`w-2 h-2 rounded-full ${targetCfg.dotColor}`} />
                {isCompleted ? "Mark Complete & Confirm" : "Update & Confirm"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Return Modal ──────────────────────────────────────── */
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
  const currentCfg = getStatusConfig(record.status || "pending");
  const returnedCfg = getStatusConfig("returned");
  const advance = Number(record.advance || 0);
  const balance = Number(record.balance || 0);
  const totalAmount = record.totalAmount || advance + balance;
  const existingReturned = Number(record.returnedAmount || 0);
  const totalPaid = totalAmount - balance; // total amount already paid by customer (advance + balance payments)
  const maxReturn = totalPaid + existingReturned; // max can return = all amounts paid by customer

  const [refundAmount, setRefundAmount] = useState(totalPaid);
  const [customInput, setCustomInput] = useState(totalPaid.toString());
  const [deliveryDate, setDeliveryDate] = useState(
    record.deliveryDate || new Date().toISOString().split("T")[0]
  );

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900">Return & Refund</h3>
            <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Status transition */}
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3 mb-5">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${currentCfg.bgColor} ${currentCfg.color}`}>
              <span className={`w-2 h-2 rounded-full ${currentCfg.dotColor}`} />
              {currentCfg.label}
            </span>
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${returnedCfg.bgColor} ${returnedCfg.color}`}>
              <span className={`w-2 h-2 rounded-full ${returnedCfg.dotColor}`} />
              {returnedCfg.label}
            </span>
          </div>

          {/* Bill info */}
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-indigo-600">
                {record.billingName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm truncate">{record.billingName}</p>
              <p className="text-xs text-gray-400">{record.customerName} • {record.product}</p>
            </div>
          </div>

          {/* Current amounts */}
          <div className="grid grid-cols-3 gap-2 text-center bg-gray-50 rounded-xl p-3 mb-5">
            <div>
              <p className="text-[10px] text-gray-400 uppercase">Total</p>
              <p className="text-sm font-bold text-gray-900">₹{totalAmount.toLocaleString("en-IN")}</p>
            </div>
            <div>
              <p className="text-[10px] text-gray-400 uppercase">Advance</p>
              <p className="text-sm font-bold text-blue-600">₹{advance.toLocaleString("en-IN")}</p>
            </div>
            <div>
              <p className="text-[10px] text-gray-400 uppercase">Balance Due</p>
              <p className="text-sm font-bold text-amber-600">₹{balance.toLocaleString("en-IN")}</p>
            </div>
          </div>

          {/* Quick refund amounts */}
          {quickAmounts.length > 0 && (
            <div className="space-y-3 mb-5">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Quick Refund</p>
              <div className="grid grid-cols-3 gap-2">
                {quickAmounts.map((q) => (
                  <button
                    key={q.desc}
                    onClick={() => {
                      setRefundAmount(q.value);
                      setCustomInput(q.value.toString());
                    }}
                    className={`flex flex-col items-center gap-1 px-3 py-3 rounded-xl border-2 text-center transition-all ${
                      refundAmount === q.value
                        ? "border-red-500 bg-red-50"
                        : "border-gray-200 hover:border-gray-300 bg-gray-50"
                    }`}
                  >
                    <span className="text-sm font-bold text-gray-900">{q.label}</span>
                    <span className="text-[10px] text-gray-500">{q.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Manual refund input */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Refund Amount (max ₹{maxReturn.toLocaleString("en-IN")})
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-semibold">₹</span>
              <input
                type="number"
                value={customInput}
                onChange={(e) => applyCustomAmount(e.target.value)}
                placeholder="Enter refund amount"
                min="0"
                max={maxReturn}
                step="1"
                className="w-full pl-8 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
              />
            </div>
          </div>

          {/* Delivery Date */}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Return Date
            </label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all text-sm"
            />
          </div>

          {/* Result preview */}
          <div className="rounded-xl p-4 border bg-red-50 border-red-200">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-semibold text-red-700">Refund Amount</span>
              <span className="text-2xl font-bold text-red-700">₹{refundAmount.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between text-xs text-red-600/70">
              <span>Paid: ₹{totalPaid.toLocaleString("en-IN")} → ₹{effectivePaid.toLocaleString("en-IN")}</span>
              <span>Advance: ₹{advance.toLocaleString("en-IN")} → ₹{effectiveAdvance.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(refundAmount, deliveryDate)}
            disabled={loading || refundAmount < 0}
            className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl shadow-md shadow-red-200 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Confirm Return
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}


/* ── Status Card ───────────────────────────────────────── */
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
  const [menuOpen, setMenuOpen] = useState(false);
  const statusCfg = getStatusConfig(record.status || "pending");
  const otherStatuses = BILLING_STATUS_OPTIONS.filter((o) => o.value !== (record.status || "pending"));

  const formatDate = (dateStr: string) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-gray-900 text-sm truncate">{record.billingName}</h4>
          <p className="text-xs text-gray-400 mt-0.5">{record.product}</p>
          {record.category === "Mobile" && record.imeiNumber && (
            <p className="text-[10px] text-gray-400 font-mono mt-0.5">IMEI: {record.imeiNumber}</p>
          )}
        </div>
        <div className="relative ml-2">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-1 rounded-lg hover:bg-gray-100 transition-colors text-gray-400"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01" />
            </svg>
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-8 z-20 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 min-w-[160px]">
                {otherStatuses.map((opt) => (
                  <button
                    key={opt.value}
                    disabled={isUpdating}
                    onClick={() => {
                      onStatusChange(record.id, opt.value);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    <span className={`w-2 h-2 rounded-full ${opt.dotColor}`} />
                    Move to {opt.label}
                  </button>
                ))}
                {isAdmin && (<><div className="border-t border-gray-100 my-1" />
                <button
                  onClick={() => {
                    onDelete(record.id);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Delete
                </button>
                </>)}
              </div>
            </>
          )}
        </div>
      </div>

      <p className="text-xs text-gray-500 mb-3 line-clamp-2">{record.description || "No description"}</p>

      {/* Date Range */}
      {record.startDate && (
        <div className="flex items-center gap-1.5 mb-3 text-xs text-gray-400">
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>Start: {formatDate(record.startDate) || "—"}</span>
        </div>
      )}
      {record.deliveryDate && (
        <div className="flex items-center gap-1.5 mb-3 text-xs text-green-600 font-medium">
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>Delivered: {formatDate(record.deliveryDate)}</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs mb-3">
        <span className="font-medium text-gray-700">{record.customerName}</span>
        <span className="text-gray-400">{record.customerNumber}</span>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-400">Total / Expense</p>
          <p className="text-sm font-bold text-gray-900">₹{getTotal(record).toLocaleString("en-IN")}</p>
        </div>
        <div className="text-right">
          {record.status === "returned" ? (
            <>
              <p className="text-xs text-green-500">Paid</p>
              <p className="text-sm font-semibold text-green-600">₹{getPaid(record).toLocaleString("en-IN")}</p>
            </>
          ) : record.balance > 0 ? (
            <>
              <p className="text-xs text-amber-500">Pending</p>
              <p className="text-sm font-semibold text-amber-600">₹{record.balance.toLocaleString("en-IN")}</p>
            </>
          ) : (
            <>
              <p className="text-xs text-green-500">Paid</p>
              <p className="text-sm font-semibold text-green-600">₹{getPaid(record).toLocaleString("en-IN")}</p>
            </>
          )}
        </div>
      </div>
      {Number(record.returnedAmount || 0) > 0 && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600 bg-red-50 rounded-lg px-2 py-1">
          <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
          <span className="font-semibold">Refunded: ₹{Number(record.returnedAmount).toLocaleString("en-IN")}</span>
        </div>
      )}

      {/* Print + Status + Deliver Buttons */}
      <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
        <button
          onClick={() => printBill(record)}
          className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Print Bill
        </button>
        {record.status === "completed" && record.balance > 0 && (
          <button
            disabled={isUpdating}
            onClick={() => onStatusChange(record.id, "completed")}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all hover:shadow-sm disabled:opacity-50 bg-green-50 text-green-700 border-green-200"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Pay Balance
          </button>
        )}
        {record.status === "completed" && (
          <button
            disabled={isUpdating}
            onClick={() => onStatusChange(record.id, "returned")}
            className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all hover:shadow-sm disabled:opacity-50 bg-red-50 text-red-700 border-red-200"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
            Return
          </button>
        )}
        {record.status !== "completed" && record.status !== "returned" && (
          <div className="flex gap-2">
            <button
              disabled={isUpdating}
              onClick={() => {
                onStatusChange(record.id, "completed");
              }}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all hover:shadow-sm disabled:opacity-50 bg-green-50 text-green-700 border-green-200"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Deliver
            </button>
            {otherStatuses.filter(o => o.value !== "completed").map((opt) => (
              <button
                key={opt.value}
                disabled={isUpdating}
                onClick={() => onStatusChange(record.id, opt.value)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all hover:shadow-sm disabled:opacity-50 ${opt.bgColor} ${opt.color}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${opt.dotColor}`} />
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Status Board ──────────────────────────────────────── */
export default function StatusBoard() {
  const { isAdmin } = useAuth();
  const [records, setRecords] = useState<BillingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<BillingStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Modal state
  const [modalRecord, setModalRecord] = useState<BillingRecord | null>(null);
  const [modalTargetStatus, setModalTargetStatus] = useState<BillingStatus>("pending");
  const [returnModalRecord, setReturnModalRecord] = useState<BillingRecord | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getAllBillings();
        setRecords(data);
      } catch (error) {
        console.error("Error fetching records:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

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
      const paymentAmount = Math.max(0, modalRecord.balance - newBalance);
      const newAdvance = modalRecord.advance + paymentAmount;

      await updateBilling(modalRecord.id, {
        status: modalTargetStatus,
        balance: newBalance,
        advance: newAdvance,
        ...(modalTargetStatus === "completed" && deliveryDate ? { deliveryDate } : {}),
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

  const term = searchTerm.toLowerCase();
  const searchFiltered = records.filter(
    (r) =>
      (r.billingName || "").toLowerCase().includes(term) ||
      (r.customerName || "").toLowerCase().includes(term) ||
      (r.product || "").toLowerCase().includes(term)
  );
  const filtered = selectedStatus
    ? searchFiltered.filter((r) => (r.status || "pending") === selectedStatus)
    : searchFiltered;

  const pendingRecords = filtered.filter((r) => (r.status || "pending") === "pending");
  const ongoingRecords = filtered.filter((r) => r.status === "ongoing");
  const completedRecords = filtered.filter((r) => r.status === "completed");
  const returnedRecords = filtered.filter((r) => r.status === "returned");

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="font-medium">Loading status board...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Balance Update Modal */}
      {modalRecord && (
        <BalanceUpdateModal
          record={modalRecord}
          targetStatus={modalTargetStatus}
          onConfirm={handleModalConfirm}
          onCancel={() => setModalRecord(null)}
          loading={updatingId === modalRecord.id}
        />
      )}

      {/* Return Modal */}
      {returnModalRecord && (
        <ReturnModal
          record={returnModalRecord}
          onConfirm={handleReturnConfirm}
          onCancel={() => setReturnModalRecord(null)}
          loading={updatingId === returnModalRecord.id}
        />
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {BILLING_STATUS_OPTIONS.map((opt) => {
          const count = searchFiltered.filter((r) => (r.status || "pending") === opt.value).length;
          const isSelected = selectedStatus === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedStatus(isSelected ? null : opt.value)}
              className={`rounded-2xl border p-3 sm:p-5 text-left transition-all cursor-pointer hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${opt.bgColor} ${
                isSelected ? "ring-2 ring-indigo-500 ring-offset-2 shadow-md" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`w-3 h-3 rounded-full ${opt.dotColor}`} />
                <span className={`text-sm font-semibold ${opt.color}`}>{opt.label}</span>
              </div>
              <p className={`text-xl sm:text-3xl font-bold mt-2 ${opt.color}`}>{count}</p>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder="Search by name, customer, or product..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
        />
      </div>

      {/* Kanban Board */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 sm:p-16 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No bills found</h3>
          <p className="text-gray-500 text-sm">
            {selectedStatus
              ? `No ${getStatusConfig(selectedStatus).label.toLowerCase()} bills.`
              : searchTerm
              ? "Try a different search term"
              : "Create your first bill to get started"}
          </p>
        </div>        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Pending Column */}
          <div className={`space-y-4 ${selectedStatus && selectedStatus !== "pending" ? "hidden" : ""}`}>
            <div className="flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <h3 className="text-sm font-bold text-amber-700 uppercase tracking-wider">Pending</h3>
              <span className="ml-auto text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {pendingRecords.length}
              </span>
            </div>
            <div className="space-y-3 min-h-[200px] bg-amber-50/50 rounded-2xl p-3 border border-amber-100">
              {pendingRecords.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-amber-300 text-sm">
                  No pending bills
                </div>
              ) : (
                pendingRecords.map((record) => (
                  <StatusCard
                    key={record.id}
                    record={record}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    isUpdating={updatingId === record.id}
                    isAdmin={isAdmin}
                  />
                ))
              )}
            </div>
          </div>

          {/* Ongoing Column */}
          <div className={`space-y-4 ${selectedStatus && selectedStatus !== "ongoing" ? "hidden" : ""}`}>
            <div className="flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <h3 className="text-sm font-bold text-blue-700 uppercase tracking-wider">Ongoing</h3>
              <span className="ml-auto text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {ongoingRecords.length}
              </span>
            </div>
            <div className="space-y-3 min-h-[200px] bg-blue-50/50 rounded-2xl p-3 border border-blue-100">
              {ongoingRecords.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-blue-300 text-sm">
                  No ongoing bills
                </div>
              ) : (
                ongoingRecords.map((record) => (
                  <StatusCard
                    key={record.id}
                    record={record}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    isUpdating={updatingId === record.id}
                    isAdmin={isAdmin}
                  />
                ))
              )}
            </div>
          </div>

          {/* Completed Column */}
          <div className={`space-y-4 ${selectedStatus && selectedStatus !== "completed" ? "hidden" : ""}`}>
            <div className="flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <h3 className="text-sm font-bold text-green-700 uppercase tracking-wider">Completed</h3>
              <span className="ml-auto text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {completedRecords.length}
              </span>
            </div>
            <div className="space-y-3 min-h-[200px] bg-green-50/50 rounded-2xl p-3 border border-green-100">
              {completedRecords.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-green-300 text-sm">
                  No completed bills
                </div>
              ) : (
                completedRecords.map((record) => (
                  <StatusCard
                    key={record.id}
                    record={record}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    isUpdating={updatingId === record.id}
                    isAdmin={isAdmin}
                  />
                ))
              )}
            </div>
          </div>

          {/* Returned Column */}
          <div className={`space-y-4 ${selectedStatus && selectedStatus !== "returned" ? "hidden" : ""}`}>
            <div className="flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <h3 className="text-sm font-bold text-red-700 uppercase tracking-wider">Returned</h3>
              <span className="ml-auto text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {returnedRecords.length}
              </span>
            </div>
            <div className="space-y-3 min-h-[200px] bg-red-50/50 rounded-2xl p-3 border border-red-100">
              {returnedRecords.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-red-300 text-sm">
                  No returned bills
                </div>
              ) : (
                returnedRecords.map((record) => (
                  <StatusCard
                    key={record.id}
                    record={record}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    isUpdating={updatingId === record.id}
                    isAdmin={isAdmin}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
