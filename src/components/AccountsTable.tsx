"use client";

import { useEffect, useState } from "react";
import { getAllBillings, deleteBilling, updateBilling } from "@/lib/billing-service";
import { getStaffList, staffLabel, StaffMember } from "@/lib/staff-service";
import { printBill } from "@/components/PrintableBill";
import { useAuth } from "@/lib/auth-context";
import { downloadAccountsPDF } from "@/lib/generate-pdf";
import {
  BillingRecord,
  BillingStatus,
  BILLING_STATUS_OPTIONS,
  getStatusConfig,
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
} from "@/components/ui";

/* ── Helper: extract images from record (handles old base64 + new Storage URLs) ── */
function getRecordImages(record: BillingRecord): string[] {
  if (record.images && record.images.length > 0) return record.images;
  const anyRecord = record as unknown as Record<string, unknown>;
  if (anyRecord.imageData && typeof anyRecord.imageData === "string") {
    return [anyRecord.imageData as string];
  }
  return [];
}

const imageIcon = (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const editIcon = (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);

const printIcon = (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
  </svg>
);

const deleteIcon = (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

/* ── Edit modal ──────────────────────────────────────────── */
function EditModal({
  record,
  onSave,
  onCancel,
  loading,
}: {
  record: BillingRecord;
  onSave: (data: Partial<BillingRecord>) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({
    customerName: record.customerName || "",
    customerNumber: record.customerNumber || "",
    product: record.product || "",
    category: record.category || "",
    imeiNumber: record.imeiNumber || "",
    description: record.description || "",
    advance: record.advance || 0,
    balance: record.balance || 0,
    totalAmount: getTotal(record),
    status: (record.status || "pending") as BillingStatus,
    startDate: record.startDate || "",
    deliveryDate: record.deliveryDate || "",
    technician: record.technician || "",
  });

  const [staff, setStaff] = useState<StaffMember[]>([]);
  useEffect(() => {
    getStaffList()
      .then(setStaff)
      .catch(() => setStaff([]));
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const updated = {
        ...prev,
        [name]: ["advance", "balance", "totalAmount"].includes(name) ? Number(value) || 0 : value,
      };
      // Keep balance = totalAmount - advance in sync
      if (name === "totalAmount" || name === "advance") {
        updated.balance = Math.max(0, updated.totalAmount - updated.advance);
      }
      return updated;
    });
  };

  return (
    <Modal
      title="Edit bill"
      subtitle={`${record.billingName} · ${record.customerName || "No customer"}`}
      onClose={onCancel}
      maxWidth="max-w-lg"
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading} className="flex-1">
            Cancel
          </Button>
          <Button variant="primary" onClick={() => onSave({ ...form })} disabled={loading} className="flex-1">
            {loading ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-customer">Customer name</label>
            <input id="edit-customer" name="customerName" value={form.customerName} onChange={handleChange} className="input-field" />
          </div>
          <div>
            <label className="field-label" htmlFor="edit-phone">Phone number</label>
            <input id="edit-phone" name="customerNumber" value={form.customerNumber} onChange={handleChange} className="input-field" />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="edit-product">Product name</label>
          <input id="edit-product" name="product" value={form.product} onChange={handleChange} className="input-field" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-category">Category</label>
            <select id="edit-category" name="category" value={form.category} onChange={handleChange} className="input-field">
              <option value="">Select</option>
              <option value="Mobile">Mobile</option>
              <option value="Appliances">Appliances</option>
            </select>
          </div>
          {form.category === "Mobile" && (
            <div>
              <label className="field-label" htmlFor="edit-imei">IMEI</label>
              <input id="edit-imei" name="imeiNumber" value={form.imeiNumber} onChange={handleChange} maxLength={15} className="input-field" />
            </div>
          )}
        </div>

        <div>
          <label className="field-label" htmlFor="edit-description">Description</label>
          <textarea id="edit-description" name="description" value={form.description} onChange={handleChange} rows={2} className="input-field resize-none" />
        </div>

        <div>
          <label className="field-label" htmlFor="edit-technician">Technician</label>
          <select id="edit-technician" name="technician" value={form.technician} onChange={handleChange} className="input-field">
            <option value="">Unassigned</option>
            {form.technician && !staff.some((s) => staffLabel(s) === form.technician) && (
              <option value={form.technician}>{form.technician}</option>
            )}
            {staff.map((member) => (
              <option key={member.uid} value={staffLabel(member)}>
                {staffLabel(member)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-start">Start date</label>
            <input id="edit-start" type="date" name="startDate" value={form.startDate} onChange={handleChange} className="input-field" />
          </div>
          <div>
            <label className="field-label" htmlFor="edit-delivery">Delivery date</label>
            <input id="edit-delivery" type="date" name="deliveryDate" value={form.deliveryDate} onChange={handleChange} className="input-field" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="edit-advance">Advance (₹)</label>
            <input id="edit-advance" type="number" name="advance" value={form.advance || ""} onChange={handleChange} min="0" step="0.01" className="input-field" />
          </div>
          <div>
            <label className="field-label" htmlFor="edit-balance">Balance (₹)</label>
            <input id="edit-balance" type="number" name="balance" value={form.balance || ""} onChange={handleChange} min="0" step="0.01" className="input-field" />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="edit-total">Total / expense (₹)</label>
          <input id="edit-total" type="number" name="totalAmount" value={form.totalAmount || ""} onChange={handleChange} min="0" step="0.01" className="input-field font-semibold" />
        </div>

        <div>
          <span className="field-label">Status</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {BILLING_STATUS_OPTIONS.map((opt) => {
              const selected = form.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, status: opt.value as BillingStatus }))}
                  aria-pressed={selected}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[12px] font-semibold transition ${
                    selected ? `${opt.bgColor} ${opt.color} border-current` : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${opt.dotColor}`} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ── Delivery modal ──────────────────────────────────────── */
function DeliveryModal({
  record,
  onSave,
  onCancel,
  loading,
}: {
  record: BillingRecord;
  onSave: (deliveryDate: string) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [date, setDate] = useState(record.deliveryDate || todayISO());

  return (
    <Modal
      title="Mark as delivered"
      subtitle={`${record.billingName} · ${record.product || "—"}`}
      onClose={onCancel}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading} className="flex-1">
            Cancel
          </Button>
          <Button variant="success" onClick={() => onSave(date)} disabled={loading || !date} className="flex-1">
            {loading ? "Saving…" : "Confirm delivery"}
          </Button>
        </div>
      }
    >
      <label className="field-label" htmlFor="delivery-date-input">
        Delivery date
      </label>
      <input
        id="delivery-date-input"
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="input-field"
      />
    </Modal>
  );
}

/* ── Main ────────────────────────────────────────────────── */
export default function AccountsTable() {
  const { isAdmin } = useAuth();
  const [records, setRecords] = useState<BillingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editingRecord, setEditingRecord] = useState<BillingRecord | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const [deliveringRecord, setDeliveringRecord] = useState<BillingRecord | null>(null);
  const [deliverLoading, setDeliverLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchRecords() {
      try {
        const data = await getAllBillings();
        if (cancelled) return;
        setRecords(data);
        setLoadError(null);
      } catch (error) {
        if (cancelled) return;
        console.error("Error fetching records:", error);
        setLoadError("Could not load the bills. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchRecords();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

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

  const handleEditSave = async (data: Partial<BillingRecord>) => {
    if (!editingRecord) return;
    setEditLoading(true);
    try {
      await updateBilling(editingRecord.id, data);
      setRecords((prev) =>
        prev.map((r) => (r.id === editingRecord.id ? { ...r, ...data, updatedAt: new Date().toISOString() } : r))
      );
      setEditingRecord(null);
    } catch (error) {
      console.error("Error updating bill:", error);
      alert("Failed to update bill.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeliverySave = async (deliveryDate: string) => {
    if (!deliveringRecord) return;
    setDeliverLoading(true);
    try {
      await updateBilling(deliveringRecord.id, { deliveryDate, status: "delivered" } as Partial<BillingRecord>);
      setRecords((prev) =>
        prev.map((r) =>
          r.id === deliveringRecord.id
            ? { ...r, deliveryDate, status: "delivered" as BillingStatus, updatedAt: new Date().toISOString() }
            : r
        )
      );
      setDeliveringRecord(null);
    } catch (error) {
      console.error("Error updating delivery:", error);
      alert("Failed to update delivery.");
    } finally {
      setDeliverLoading(false);
    }
  };

  const openMultiImagePreview = (images: string[], startIdx: number) => {
    setPreviewImages(images);
    setPreviewIndex(startIdx);
    setPreviewImage(images[startIdx]);
  };

  const handleDownloadPreviewImage = async () => {
    if (!previewImage) return;
    const filename = previewImages.length > 1 ? `product_image_${previewIndex + 1}.jpg` : "product_image.jpg";

    const res = await fetch(previewImage);
    const blob = await res.blob();

    const showSaveFilePicker = (window as unknown as { showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
    if (showSaveFilePicker) {
      try {
        const handle = await showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: "JPEG Image", accept: { "image/jpeg": [".jpg", ".jpeg"] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const term = searchTerm.toLowerCase();
  const filtered = records.filter((r) => {
    const matchesSearch =
      !term ||
      (r.billingName || "").toLowerCase().includes(term) ||
      (r.customerName || "").toLowerCase().includes(term) ||
      (r.customerNumber || "").toLowerCase().includes(term) ||
      (r.product || "").toLowerCase().includes(term);

    if (!dateFrom && !dateTo) return matchesSearch;
    const created = new Date(r.createdAt);
    if (dateFrom && created < new Date(dateFrom)) return false;
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      if (created > to) return false;
    }
    return matchesSearch;
  });

  // Refunds are subtracted so the three cards reconcile with the dashboard.
  const totalExpense = records.reduce((sum, r) => sum + getTotal(r) - Number(r.returnedAmount || 0), 0);
  const totalAdvance = records.reduce(
    (sum, r) => sum + Number(r.advance || 0) - Number(r.returnedAmount || 0),
    0
  );
  const totalBalance = records.reduce(
    (sum, r) => sum + (r.status === "returned" ? 0 : Number(r.balance || 0)),
    0
  );

  const summary = [
    { label: "Total / expense", value: totalExpense, tone: "text-slate-900", hint: "Net of refunds" },
    { label: "Advance collected", value: totalAdvance, tone: "text-indigo-600", hint: "Money received" },
    { label: "Balance pending", value: totalBalance, tone: "text-amber-600", hint: "Still to collect" },
  ];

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

      {loading ? (
        <LoadingBlock label="Loading bills…" />
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {summary.map((card) => (
              <div key={card.label} className="app-card p-4 sm:p-5">
                <p className="text-[12.5px] font-medium text-slate-500">{card.label}</p>
                <p className={`mt-2 text-[24px] font-semibold leading-none tracking-tight ${card.tone}`}>
                  ₹{card.value.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </p>
                <p className="mt-1.5 text-[11.5px] text-slate-400">{card.hint}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <SearchField
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Search bill no, customer, phone or product…"
                className="sm:max-w-md sm:flex-1"
              />
              <div className="flex items-center gap-2">
                <span className="text-[12.5px] font-medium text-slate-500">
                  {filtered.length} bill{filtered.length !== 1 ? "s" : ""}
                </span>
                <Button
                  variant="secondary"
                  onClick={() => downloadAccountsPDF(filtered, { searchTerm, dateFrom, dateTo })}
                  disabled={filtered.length === 0}
                  className="ml-auto sm:ml-0"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export PDF
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="date-from">From</label>
                <input id="date-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field !py-2" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500" htmlFor="date-to">To</label>
                <input id="date-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field !py-2" />
              </div>
              {(dateFrom || dateTo) && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                >
                  Clear dates
                </Button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No bills found"
              description={searchTerm ? "Try a different search term." : "Create your first bill to get started."}
            />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 lg:hidden">
                {filtered.map((record) => {
                  const statusCfg = getStatusConfig(record.status || "pending");
                  const images = getRecordImages(record);
                  return (
                    <article key={record.id} className="app-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[13.5px] font-semibold text-indigo-600">{record.billingName}</p>
                          <p className="mt-0.5 text-[11.5px] text-slate-400">{formatDay(record.createdAt)}</p>
                        </div>
                        <Badge label={statusCfg.label} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />
                      </div>

                      <div className="mt-3">
                        <p className="text-[13.5px] font-semibold text-slate-900">{record.product || "—"}</p>
                        {record.category === "Mobile" && record.imeiNumber && (
                          <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">IMEI {record.imeiNumber}</p>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[12px]">
                        <span className="font-medium text-slate-700">{record.customerName || "—"}</span>
                        <span className="text-slate-400">{record.customerNumber || ""}</span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-slate-400">
                        {record.startDate && <span>Start {formatDay(record.startDate)}</span>}
                        {record.deliveryDate && <span className="font-medium text-emerald-600">Delivered {formatDay(record.deliveryDate)}</span>}
                        {record.technician && <span className="text-indigo-500">Tech {record.technician}</span>}
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Advance</p>
                          <p className="text-[13px] font-semibold text-indigo-600">₹{Number(record.advance || 0).toLocaleString("en-IN")}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Paid</p>
                          <p className="text-[13px] font-semibold text-emerald-600">₹{getPaid(record).toLocaleString("en-IN")}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400">Total</p>
                          <p className="text-[13px] font-semibold text-slate-900">₹{getTotal(record).toLocaleString("en-IN")}</p>
                        </div>
                      </div>

                      {Number(record.returnedAmount || 0) > 0 && (
                        <p className="mt-2 text-[11px] font-semibold text-red-600">
                          Refunded ₹{Number(record.returnedAmount).toLocaleString("en-IN")}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                        {images.length > 0 && (
                          <Button variant="infoSoft" onClick={() => openMultiImagePreview(images, 0)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                            {imageIcon}
                            Image{images.length > 1 ? ` (${images.length})` : ""}
                          </Button>
                        )}
                        <Button variant="warningSoft" onClick={() => setEditingRecord(record)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                          {editIcon}
                          Edit
                        </Button>
                        {record.status !== "completed" && record.status !== "delivered" && (
                          <Button variant="successSoft" onClick={() => setDeliveringRecord(record)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Deliver
                          </Button>
                        )}
                        <Button variant="infoSoft" onClick={() => printBill(record)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                          {printIcon}
                          Print
                        </Button>
                        {isAdmin && (
                          <Button variant="dangerSoft" onClick={() => handleDelete(record.id)} className="!px-2.5 !py-1.5 !text-[11.5px]" aria-label="Delete bill">
                            {deleteIcon}
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="app-card hidden overflow-hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70">
                        {["Bill", "Product", "Dates", "Customer", "Status", "Advance", "Paid", "Total", "Actions"].map((h, i) => (
                          <th
                            key={h}
                            className={`px-4 py-3 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 ${
                              i === 4 || i === 8 ? "text-center" : i > 4 ? "text-right" : "text-left"
                            }`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((record) => {
                        const statusCfg = getStatusConfig(record.status || "pending");
                        const images = getRecordImages(record);
                        return (
                          <tr key={record.id} className="align-top transition hover:bg-slate-50/60">
                            <td className="px-4 py-3.5">
                              <p className="font-mono text-[12.5px] font-semibold text-indigo-600">{record.billingName}</p>
                              <p className="mt-0.5 text-[11px] text-slate-400">{formatDay(record.createdAt)}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="max-w-[160px] truncate text-[12.5px] font-medium text-slate-800">{record.product || "—"}</p>
                              {record.category === "Mobile" && record.imeiNumber && (
                                <p className="mt-0.5 max-w-[160px] truncate font-mono text-[10px] text-slate-400">{record.imeiNumber}</p>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="whitespace-nowrap text-[11.5px] text-slate-500">Start {record.startDate ? formatDay(record.startDate) : "—"}</p>
                              {record.deliveryDate && (
                                <p className="mt-0.5 whitespace-nowrap text-[11.5px] font-medium text-emerald-600">Delivered {formatDay(record.deliveryDate)}</p>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="max-w-[150px] truncate text-[12.5px] font-medium text-slate-800">{record.customerName || "—"}</p>
                              <p className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">{record.customerNumber || ""}</p>
                              {record.technician && <p className="mt-0.5 truncate text-[10.5px] text-indigo-500">{record.technician}</p>}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Badge label={statusCfg.label} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <span className="whitespace-nowrap text-[12.5px] font-semibold text-indigo-600">
                                ₹{Number(record.advance || 0).toLocaleString("en-IN")}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <span className="whitespace-nowrap text-[12.5px] font-semibold text-emerald-600">
                                ₹{getPaid(record).toLocaleString("en-IN")}
                              </span>
                              {Number(record.returnedAmount || 0) > 0 && (
                                <p className="mt-0.5 whitespace-nowrap text-[10px] text-red-500">−₹{Number(record.returnedAmount).toLocaleString("en-IN")}</p>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <span className="whitespace-nowrap text-[12.5px] font-semibold text-slate-900">
                                ₹{getTotal(record).toLocaleString("en-IN")}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {images.length > 0 && (
                                  <button onClick={() => openMultiImagePreview(images, 0)} title="View image(s)" className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100">
                                    {imageIcon}
                                  </button>
                                )}
                                <button onClick={() => setEditingRecord(record)} title="Edit bill" className="rounded-lg bg-amber-50 p-1.5 text-amber-600 transition hover:bg-amber-100">
                                  {editIcon}
                                </button>
                                {record.status !== "completed" && record.status !== "delivered" && (
                                  <button onClick={() => setDeliveringRecord(record)} title="Mark as delivered" className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 transition hover:bg-emerald-100">
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  </button>
                                )}
                                <button onClick={() => printBill(record)} title="Print bill" className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100">
                                  {printIcon}
                                </button>
                                {isAdmin && (
                                  <button onClick={() => handleDelete(record.id)} title="Delete bill" className="rounded-lg bg-red-50 p-1.5 text-red-600 transition hover:bg-red-100">
                                    {deleteIcon}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Image preview */}
      {previewImage && previewImages.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" onClick={() => { setPreviewImage(null); setPreviewImages([]); }}>
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h3 className="text-[14px] font-semibold text-slate-900">
                Product image
                {previewImages.length > 1 && (
                  <span className="ml-2 text-[12px] font-normal text-slate-400">{previewIndex + 1} / {previewImages.length}</span>
                )}
              </h3>
              <div className="flex items-center gap-1">
                {previewImages.length > 1 && (
                  <>
                    <button
                      onClick={() => {
                        const idx = (previewIndex - 1 + previewImages.length) % previewImages.length;
                        setPreviewIndex(idx);
                        setPreviewImage(previewImages[idx]);
                      }}
                      aria-label="Previous image"
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <button
                      onClick={() => {
                        const idx = (previewIndex + 1) % previewImages.length;
                        setPreviewIndex(idx);
                        setPreviewImage(previewImages[idx]);
                      }}
                      aria-label="Next image"
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </>
                )}
                <button onClick={handleDownloadPreviewImage} title="Save image as…" aria-label="Download image" className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                </button>
                <button onClick={() => { setPreviewImage(null); setPreviewImages([]); }} aria-label="Close preview" className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>
            <div className="p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewImage} alt="Product" className="max-h-[65vh] w-full rounded-xl bg-slate-50 object-contain" />
            </div>
            {previewImages.length > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 pb-4">
                {previewImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setPreviewIndex(idx); setPreviewImage(img); }}
                    className={`h-11 w-11 overflow-hidden rounded-lg border-2 transition ${
                      idx === previewIndex ? "border-indigo-500 shadow-sm" : "border-slate-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {editingRecord && (
        <EditModal record={editingRecord} onSave={handleEditSave} onCancel={() => setEditingRecord(null)} loading={editLoading} />
      )}

      {deliveringRecord && (
        <DeliveryModal record={deliveringRecord} onSave={handleDeliverySave} onCancel={() => setDeliveringRecord(null)} loading={deliverLoading} />
      )}
    </div>
  );
}
