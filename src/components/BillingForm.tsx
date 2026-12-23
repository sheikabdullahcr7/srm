"use client";

import { useEffect, useState } from "react";
import {
  BillNumberTakenError,
  createBilling,
  getNextBillNumber,
  isBillNumberAvailable,
} from "@/lib/billing-service";
import { getStaffList, staffLabel, StaffMember } from "@/lib/staff-service";
import { BillingFormData, BillingStatus, BILLING_STATUS_OPTIONS } from "@/types/billing";
import { printBill } from "@/components/PrintableBill";
import BarcodeScanner from "@/components/BarcodeScanner";
import ImageUploadField from "@/components/ImageUploadField";
import { todayISO } from "@/lib/date";

type NumberMode = "auto" | "manual";

const NUMBER_MODE_KEY = "srm-bill-number-mode";

function readStoredNumberMode(): NumberMode {
  if (typeof window === "undefined") return "auto";
  try {
    return window.localStorage.getItem(NUMBER_MODE_KEY) === "manual" ? "manual" : "auto";
  } catch {
    return "auto";
  }
}

/**
 * Fresh blank bill. Built per call rather than captured once at import time so
 * the default start date cannot go stale (or land on yesterday via UTC) in a
 * session that stays open past midnight.
 */
function initialFormData(): BillingFormData {
  return {
    billingName: "",
    product: "",
    category: "",
    imeiNumber: "",
    description: "",
    customerName: "",
    customerNumber: "",
    advance: 0,
    balance: 0,
    status: "pending",
    startDate: todayISO(),
    deliveryDate: "",
    technician: "",
    images: [],
  };
}

function Section({
  step,
  title,
  description,
  children,
}: {
  step: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="app-card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-bold text-indigo-600">
          {step}
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export default function BillingForm() {
  const [formData, setFormData] = useState<BillingFormData>(initialFormData);
  const totalAmount = Number(formData.advance || 0) + Number(formData.balance || 0);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  /* Bill number: the automatic sequence keeps running, and manual entry is
     always available. The chosen mode is remembered between sessions. */
  const [numberMode, setNumberMode] = useState<NumberMode>(readStoredNumberMode);
  const [autoNumber, setAutoNumber] = useState("");
  const [manualNumber, setManualNumber] = useState("");
  const [refreshingNumber, setRefreshingNumber] = useState(false);
  const [numberError, setNumberError] = useState<string | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  const effectiveNumber =
    numberMode === "manual" ? manualNumber.trim() || autoNumber : autoNumber;

  // Auto-fetch next bill number on mount
  useEffect(() => {
    let cancelled = false;
    getNextBillNumber()
      .then((num) => {
        if (!cancelled) setAutoNumber(num);
      })
      .catch(() => {
        if (!cancelled) setAutoNumber("");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Manual refresh from the bill number card
  const refreshAutoNumber = async () => {
    setRefreshingNumber(true);
    try {
      setAutoNumber(await getNextBillNumber());
    } catch {
      setAutoNumber("");
    } finally {
      setRefreshingNumber(false);
    }
  };

  // Remember the numbering mode so "Manual" continues after a reload
  useEffect(() => {
    try {
      window.localStorage.setItem(NUMBER_MODE_KEY, numberMode);
    } catch {
      /* storage unavailable — the mode simply is not remembered */
    }
  }, [numberMode]);

  // Load the staff list for the technician dropdown
  useEffect(() => {
    getStaffList()
      .then(setStaff)
      .catch(() => setStaff([]));
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "advance" || name === "balance" ? Number(value) || 0 : value,
    }));
  };

  const switchNumberMode = (mode: NumberMode) => {
    setNumberMode(mode);
    setNumberError(null);
    if (mode === "manual") setManualNumber("");
  };

  const handleManualNumberChange = (value: string) => {
    setManualNumber(value);
    if (numberError) setNumberError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setNumberError(null);

    const manual = numberMode === "manual" ? manualNumber.trim() : "";

    try {
      // A duplicate manual number is rejected here with a clear message rather
      // than silently renumbered behind the operator's back.
      if (numberMode === "manual" && manual) {
        const available = await isBillNumberAvailable(manual);
        if (!available) {
          setNumberError(`"${manual}" is already used by another bill. Enter a different number or switch to Auto.`);
          setLoading(false);
          return;
        }
      }

      // createBilling decides the final number: a typed manual number is kept,
      // an empty one (or Auto mode) continues the automatic sequence. It returns
      // the stored number so the printed bill matches the saved record.
      const { id, billingName } = await createBilling(
        { ...formData, billingName: manual },
        { manualNumber: numberMode === "manual" }
      );

      setMessage({ type: "success", text: `Bill ${billingName} created successfully. Opening print view…` });

      const newRecord = {
        id,
        ...formData,
        billingName,
        totalAmount,
        advance: Number(formData.advance || 0),
        balance: Number(formData.balance || 0),
        status: formData.status || "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      printBill(newRecord);

      // Prepare the next bill: refresh the automatic number, clear the manual
      // entry, and keep the selected numbering mode.
      const nextNum = await getNextBillNumber();
      setAutoNumber(nextNum);
      setManualNumber("");
      setFormData(initialFormData());
    } catch (error) {
      console.error("Error creating bill:", error);
      if (error instanceof BillNumberTakenError) {
        setNumberError(`"${error.billNumber}" is already used by another bill. Enter a different number or switch to Auto.`);
        setMessage({ type: "error", text: "That bill number is already taken." });
      } else {
        setMessage({ type: "error", text: "Failed to create bill. Please try again." });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      {/* ── Main column ── */}
      <div className="space-y-5">
        {message && (
          <div
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm font-medium ${
              message.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={message.type === "success" ? "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" : "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"} />
            </svg>
            {message.text}
          </div>
        )}

        {/* Bill number */}
        <section className="app-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">Bill number</h2>
              <p className="mt-0.5 text-[13px] text-slate-500">
                Automatic numbering continues from the last bill — or type your own number.
              </p>
            </div>
            <div
              className="inline-flex shrink-0 rounded-xl bg-slate-100 p-1"
              role="group"
              aria-label="Bill number mode"
            >
              {(["auto", "manual"] as NumberMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => switchNumberMode(mode)}
                  aria-pressed={numberMode === mode}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    numberMode === mode
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {numberMode === "auto" ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-lg font-semibold tracking-wide text-indigo-900">
                      {autoNumber || "…"}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-500">
                      Next automatic number
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={refreshAutoNumber}
                  disabled={refreshingNumber}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-white disabled:opacity-50"
                  title="Refresh the automatic number"
                >
                  <svg className={`h-4 w-4 ${refreshingNumber ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              </div>
            ) : (
              <div>
                <label htmlFor="billNumber" className="field-label">
                  Bill number
                </label>
                <input
                  id="billNumber"
                  type="text"
                  value={manualNumber}
                  onChange={(e) => handleManualNumberChange(e.target.value)}
                  placeholder={autoNumber ? `Leave blank for ${autoNumber}` : "e.g. 1250 or BL-0125"}
                  maxLength={40}
                  autoComplete="off"
                  spellCheck={false}
                  className={`input-field font-medium tracking-wide ${numberError ? "border-red-300" : ""}`}
                />
                <p className="field-help">
                  Leave this blank and the automatic number{" "}
                  {autoNumber ? <span className="font-semibold text-slate-700">{autoNumber}</span> : "is used"} instead.
                </p>
              </div>
            )}
            {numberError && <p className="field-error">{numberError}</p>}
          </div>
        </section>

        {/* Customer */}
        <Section step="1" title="Customer details" description="Who is leaving the item for service.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customerName" className="field-label">
                Customer name
              </label>
              <input
                type="text"
                id="customerName"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                required
                placeholder="Full name"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="customerNumber" className="field-label">
                Phone number
              </label>
              <input
                type="tel"
                id="customerNumber"
                name="customerNumber"
                value={formData.customerNumber}
                onChange={handleChange}
                required
                placeholder="10-digit mobile number"
                className="input-field"
              />
            </div>
          </div>
        </Section>

        {/* Device */}
        <Section step="2" title="Device & service" description="What was received and the work required.">
          <div className="space-y-4">
            <div>
              <label htmlFor="product" className="field-label">
                Product name
              </label>
              <input
                type="text"
                id="product"
                name="product"
                value={formData.product}
                onChange={handleChange}
                required
                placeholder="e.g. Samsung Galaxy S24, LG Washing Machine"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="category" className="field-label">
                  Category
                </label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  required
                  className="input-field"
                >
                  <option value="">Select category</option>
                  <option value="Mobile">Mobile</option>
                  <option value="Appliances">Appliances</option>
                </select>
              </div>
              {formData.category === "Mobile" && (
                <div>
                  <label htmlFor="imeiNumber" className="field-label">
                    IMEI number
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      id="imeiNumber"
                      name="imeiNumber"
                      value={formData.imeiNumber}
                      onChange={handleChange}
                      required
                      placeholder="15-digit IMEI"
                      maxLength={15}
                      className="input-field flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => setShowScanner(true)}
                      className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 text-slate-500 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                      title="Scan barcode"
                      aria-label="Scan barcode"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="description" className="field-label">
                Problem description
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                required
                placeholder="What is wrong with the item, and what was agreed with the customer"
                className="input-field resize-none"
              />
            </div>

            <div>
              <label htmlFor="technician" className="field-label">
                Technician <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="technician"
                name="technician"
                value={formData.technician || ""}
                onChange={handleChange}
                className="input-field"
              >
                <option value="">Unassigned</option>
                {staff.map((member) => (
                  <option key={member.uid} value={staffLabel(member)}>
                    {staffLabel(member)}
                  </option>
                ))}
              </select>
              {staff.length === 0 && (
                <p className="field-help">No staff found — add staff from the Staff Management page.</p>
              )}
            </div>

            <ImageUploadField
              value={formData.images?.[0] ?? null}
              onChange={(dataUrl) =>
                setFormData((prev) => ({ ...prev, images: dataUrl ? [dataUrl] : [] }))
              }
              downloadName={`${effectiveNumber || "bill"}_product.jpg`}
              onError={(text) => setMessage({ type: "error", text })}
            />
          </div>
        </Section>

        {/* Schedule */}
        <Section step="3" title="Schedule" description="When the item came in and when it is expected back.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="startDate" className="field-label">
                Start date
              </label>
              <input
                type="date"
                id="startDate"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                required
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="deliveryDate" className="field-label">
                Delivery date <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="date"
                id="deliveryDate"
                name="deliveryDate"
                value={formData.deliveryDate}
                onChange={handleChange}
                min={formData.startDate}
                className="input-field"
              />
            </div>
          </div>
        </Section>

        {/* Payment */}
        <Section step="4" title="Payment" description="Amounts agreed at the counter.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="advance" className="field-label">
                Advance paid (₹) <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="number"
                id="advance"
                name="advance"
                value={formData.advance || ""}
                onChange={handleChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="input-field"
              />
            </div>
            <div>
              <label htmlFor="balance" className="field-label">
                Balance due (₹) <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="number"
                id="balance"
                name="balance"
                value={formData.balance || ""}
                onChange={handleChange}
                min="0"
                step="0.01"
                placeholder="0.00"
                className="input-field"
              />
            </div>
          </div>
        </Section>

        {/* Status */}
        <Section step="5" title="Status" description="Where this job stands right now.">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {BILLING_STATUS_OPTIONS.map((option) => {
              const isSelected = formData.status === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, status: option.value as BillingStatus }))}
                  aria-pressed={isSelected}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[13px] font-semibold transition ${
                    isSelected
                      ? `${option.bgColor} ${option.color} border-current shadow-sm`
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${option.dotColor}`} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </Section>
      </div>

      {/* ── Summary column ── */}
      <aside className="space-y-4 lg:sticky lg:top-6">
        <div className="app-card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Bill summary</h2>
            <p className="mt-0.5 text-xs text-slate-500">Review before saving and printing.</p>
          </div>

          <dl className="space-y-3 px-5 py-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Bill number</dt>
              <dd className="truncate font-mono text-[13px] font-semibold text-slate-900">
                {effectiveNumber || "Auto"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Customer</dt>
              <dd className="truncate font-medium text-slate-900">{formData.customerName || "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Advance</dt>
              <dd className="font-medium text-slate-900">
                ₹{Number(formData.advance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Balance</dt>
              <dd className="font-medium text-slate-900">
                ₹{Number(formData.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </dd>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
              <dt className="text-[13px] font-medium text-slate-600">Total / expense</dt>
              <dd className="text-2xl font-semibold tracking-tight text-slate-900">
                ₹{totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </dd>
            </div>
          </dl>

          <div className="px-5 pb-5">
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 disabled:cursor-not-allowed disabled:bg-indigo-400"
            >
              {loading ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Creating bill…
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  Create bill &amp; print
                </>
              )}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-400">
              Opens the print preview right after saving.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white/70 p-4 text-[12px] leading-relaxed text-slate-500">
          <span className="font-semibold text-slate-700">Numbering tip:</span> leave Manual blank to keep the
          automatic sequence running — the next number is filled in for you.
        </div>
      </aside>

      {/* Barcode Scanner Modal */}
      {showScanner && (
        <BarcodeScanner
          onScan={(code) => {
            setFormData((prev) => ({ ...prev, imeiNumber: code }));
            setShowScanner(false);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}
    </form>
  );
}
