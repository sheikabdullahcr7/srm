"use client";

import { useEffect, useState } from "react";
import { getAllBillings, deleteBilling, updateBilling } from "@/lib/billing-service";
import { getStaffList, staffLabel, StaffMember } from "@/lib/staff-service";
import { printBill } from "@/components/PrintableBill";
import { useAuth } from "@/lib/auth-context";
import { downloadAccountsPDF } from "@/lib/generate-pdf";
import { BillingRecord, BillingStatus, BILLING_STATUS_OPTIONS, getStatusConfig, getTotal, getPaid } from "@/types/billing";

/* ── Helper: extract images from record (handles old base64 + new Storage URLs) ── */
function getRecordImages(record: BillingRecord): string[] {
  if (record.images && record.images.length > 0) return record.images;
  // Backward compat: old records had single base64 imageData field
  const anyRecord = record as unknown as Record<string, unknown>;
  if (anyRecord.imageData && typeof anyRecord.imageData === "string") {
    return [anyRecord.imageData as string];
  }
  return [];
}

/* ── Edit Modal ──────────────────────────────────────── */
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
    totalAmount: record.totalAmount || (record.advance || 0) + (record.balance || 0),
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Edit Bill</h3>
            <p className="text-xs text-gray-400">{record.billingName}</p>
          </div>
          <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Customer */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Customer Name</label>
              <input name="customerName" value={form.customerName} onChange={handleChange}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Customer Number</label>
              <input name="customerNumber" value={form.customerNumber} onChange={handleChange}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
          </div>

          {/* Product */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Product Name</label>
            <input name="product" value={form.product} onChange={handleChange}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>

          {/* Category + IMEI */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Category</label>
              <select name="category" value={form.category} onChange={handleChange}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
                <option value="">Select</option>
                <option value="Mobile">Mobile</option>
                <option value="Appliances">Appliances</option>
              </select>
            </div>
            {form.category === "Mobile" && (
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">IMEI</label>
                <input name="imeiNumber" value={form.imeiNumber} onChange={handleChange} maxLength={15}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Description</label>
            <textarea name="description" value={form.description} onChange={handleChange} rows={2}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none" />
          </div>

          {/* Technician */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Technician</label>
            <select name="technician" value={form.technician} onChange={handleChange}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              <option value="">Select technician</option>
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

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Start Date</label>
              <input type="date" name="startDate" value={form.startDate} onChange={handleChange}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Delivery Date</label>
              <input type="date" name="deliveryDate" value={form.deliveryDate} onChange={handleChange}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
          </div>
          {/* Amounts */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Advance (Rs.)</label>
              <input type="number" name="advance" value={form.advance || ""} onChange={handleChange} min="0" step="0.01"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Balance (Rs.)</label>
              <input type="number" name="balance" value={form.balance || ""} onChange={handleChange} min="0" step="0.01"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-2">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {BILLING_STATUS_OPTIONS.map((opt) => {
                const sel = form.status === opt.value;
                return (
                  <button key={opt.value} type="button"
                    onClick={() => setForm((p) => ({ ...p, status: opt.value as BillingStatus }))}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border-2 text-xs font-semibold transition-all ${
                      sel ? `${opt.bgColor} ${opt.color} border-current` : "bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100"
                    }`}>
                    <span className={`w-2 h-2 rounded-full ${opt.dotColor}`} />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Total / Expense */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Total / Expense (Rs.)</label>
            <input type="number" name="totalAmount" value={form.totalAmount || ""} onChange={handleChange} min="0" step="0.01"
              className="w-full px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-lg text-sm font-semibold text-indigo-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex gap-3 rounded-b-2xl">
          <button onClick={onCancel} disabled={loading}
            className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors disabled:opacity-50 text-sm">
            Cancel
          </button>
          <button onClick={() => onSave({ ...form })} disabled={loading}
            className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm">
            {loading ? (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Delivery Date Modal ──────────────────────────────── */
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
  const [date, setDate] = useState(record.deliveryDate || new Date().toISOString().split("T")[0]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-1">Mark as Delivered</h3>
        <p className="text-sm text-gray-500 mb-4">{record.billingName} — {record.product}</p>

        <label className="block text-xs font-semibold text-gray-500 mb-1">Delivery Date</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm mb-4 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />

        <div className="flex gap-3">
          <button onClick={onCancel} disabled={loading}
            className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition-colors">
            Cancel
          </button>
          <button onClick={() => onSave(date)} disabled={loading || !date}
            className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl shadow-md text-sm transition-all disabled:opacity-50">
            {loading ? "Saving..." : "Confirm Delivery"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Component ──────────────────────────────────── */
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

  // Edit state
  const [editingRecord, setEditingRecord] = useState<BillingRecord | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  // Delivery state
  const [deliveringRecord, setDeliveringRecord] = useState<BillingRecord | null>(null);
  const [deliverLoading, setDeliverLoading] = useState(false);

  useEffect(() => {
    async function fetchRecords() {
      setLoading(true);
      try {
        const data = await getAllBillings();
        setRecords(data);
      } catch (error) {
        console.error("Error fetching records:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchRecords();
  }, []);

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
      await updateBilling(deliveringRecord.id, { deliveryDate, status: "completed" } as Partial<BillingRecord>);
      setRecords((prev) =>
        prev.map((r) =>
          r.id === deliveringRecord.id
            ? { ...r, deliveryDate, status: "completed" as BillingStatus, updatedAt: new Date().toISOString() }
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
    const filename = previewImages.length > 1
      ? `product_image_${previewIndex + 1}.jpg`
      : "product_image.jpg";

    const res = await fetch(previewImage);
    const blob = await res.blob();

    // Try File System Access API (Chrome/Edge) — lets user pick folder
    const showSaveFilePicker = (window as unknown as { showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
    if (showSaveFilePicker) {
      try {
        const handle = await showSaveFilePicker({
          suggestedName: filename,
          types: [
            {
              description: "JPEG Image",
              accept: { "image/jpeg": [".jpg", ".jpeg"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    // Fallback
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

  const totalRevenue = records.reduce((sum, r) => sum + getTotal(r), 0);
  const totalAdvance = records.reduce((sum, r) => sum + r.advance - Number(r.returnedAmount || 0), 0);
  const totalBalance = records.reduce((sum, r) => sum + (r.status === "returned" ? 0 : r.balance), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="font-medium">Loading bills...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 bg-green-100 rounded-xl flex items-center justify-center">
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Total Revenue</span>
          </div>
          <p className="text-2xl font-bold text-gray-900">Rs.{totalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 bg-blue-100 rounded-xl flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Advance Collected</span>
          </div>
          <p className="text-2xl font-bold text-blue-600">Rs.{totalAdvance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center">
              <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Balance Pending</span>
          </div>
          <p className="text-2xl font-bold text-amber-600">Rs.{totalBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
        </div>
      </div>

      {/* Search, Date Filter & Count */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search by bill no, name, customer, phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500 font-medium">
              {filtered.length} bill{filtered.length !== 1 ? "s" : ""} found
            </span>
            <button
              onClick={() => downloadAccountsPDF(filtered, { searchTerm, dateFrom, dateTo })}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white text-sm font-semibold rounded-xl shadow-sm transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>
        {/* Date range filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-xs font-medium text-gray-500">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-500">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {(dateFrom || dateTo) && (
            <button
              onClick={() => { setDateFrom(""); setDateTo(""); }}
              className="text-xs font-medium text-red-500 hover:text-red-700 underline"
            >
              Clear dates
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 sm:p-16 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No bills found</h3>
          <p className="text-gray-500 text-sm">
            {searchTerm ? "Try a different search term" : "Create your first bill to get started"}
          </p>
        </div>
      ) : (
        <>
          {/* ── Mobile Cards (visible < md) ── */}
          <div className="md:hidden space-y-3">
            {filtered.map((record) => {
              const statusCfg = getStatusConfig(record.status || "pending");
              const images = getRecordImages(record);
              return (
                <div
                  key={record.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3"
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 text-sm truncate">{record.billingName}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(record.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 ml-2 ${statusCfg.bgColor} ${statusCfg.color}`}>
                      <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`} />
                      {statusCfg.label}
                    </span>
                  </div>

                  {/* Product */}
                  <div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700">
                      {record.product}
                    </span>
                    {record.category === "Mobile" && record.imeiNumber && (
                      <p className="text-[10px] text-gray-400 mt-1 font-mono">IMEI: {record.imeiNumber}</p>
                    )}
                  </div>

                  {/* Dates */}
                  <div className="text-xs text-gray-400 space-y-0.5">
                    {record.startDate && <p>Start: {new Date(record.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>}
                    {record.deliveryDate && <p className="text-green-600 font-medium">Delivered: {new Date(record.deliveryDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>}
                    {!record.startDate && !record.deliveryDate && <span className="text-gray-300">—</span>}
                  </div>

                  {/* Customer */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{record.customerName}</p>
                      <p className="text-xs text-gray-400">{record.customerNumber}</p>
                      {record.technician && (
                        <p className="text-xs text-indigo-500 mt-0.5">Tech: {record.technician}</p>
                      )}
                    </div>
                  </div>

                  {/* Amounts */}
                  <div className="grid grid-cols-3 gap-2 text-center bg-gray-50 rounded-xl p-3">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase">Advance</p>
                      <p className="text-sm font-bold text-blue-600">Rs.{record.advance.toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase">Paid</p>
                      <p className="text-sm font-bold text-green-600">Rs.{getPaid(record).toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase">Total / Expense</p>
                      <p className="text-sm font-bold text-gray-900">Rs.{getTotal(record).toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                  {Number(record.returnedAmount || 0) > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600 bg-red-50 rounded-lg px-2 py-1">
                      <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                      <span className="font-semibold">Refunded: Rs.{Number(record.returnedAmount).toLocaleString("en-IN")}</span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 flex-wrap">
                    {/* Image(s) */}
                    {images.length > 0 && (
                      <button
                        onClick={() => openMultiImagePreview(images, 0)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        Image{images.length > 1 ? `s (${images.length})` : ""}
                      </button>
                    )}

                    {/* Edit */}
                    <button
                      onClick={() => setEditingRecord(record)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-600 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Edit
                    </button>

                    {/* Deliver */}
                    {record.status !== "completed" && (
                      <button
                        onClick={() => setDeliveringRecord(record)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-green-600 bg-green-50 rounded-xl hover:bg-green-100 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Deliver
                      </button>
                    )}

                    {/* Print */}
                    <button
                      onClick={() => printBill(record)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                      Print
                    </button>

                    {/* Delete (admin only) */}
                    {isAdmin && (
                    <button
                      onClick={() => handleDelete(record.id)}
                      className="flex items-center justify-center px-3 py-2 text-xs font-medium text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Desktop Table (visible >= md) ── */}
          <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Bill No.</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Product</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Dates</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                    <th className="text-center px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-right px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Advance</th>
                    <th className="text-right px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Paid</th>
                    <th className="text-right px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                    <th className="text-center px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((record) => {
                    const statusCfg = getStatusConfig(record.status || "pending");
                    const images = getRecordImages(record);
                    return (
                      <tr key={record.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-4">
                          <div>
                            <p className="font-semibold text-gray-900 text-sm">{record.billingName}</p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              {new Date(record.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700">
                              {record.product}
                            </span>
                            {record.category === "Mobile" && record.imeiNumber && (
                              <p className="text-[10px] text-gray-400 mt-1 font-mono">IMEI: {record.imeiNumber}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-xs text-gray-500 space-y-0.5">
                            {record.startDate && <p>Start: {new Date(record.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>}
                            {record.deliveryDate && <p className="text-green-600 font-medium">Delivered: {new Date(record.deliveryDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>}
                            {!record.startDate && !record.deliveryDate && <span className="text-gray-300">—</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-gray-900 text-sm">{record.customerName}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{record.customerNumber}</p>
                          {record.technician && (
                            <p className="text-xs text-indigo-500 mt-0.5">Tech: {record.technician}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold border ${statusCfg.bgColor} ${statusCfg.color}`}>
                            <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`} />
                            {statusCfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <span className="font-semibold text-blue-600 text-sm">Rs.{record.advance.toLocaleString("en-IN")}</span>
                          {Number(record.returnedAmount || 0) > 0 && (
                            <p className="text-[10px] text-red-500 mt-0.5">- Rs.{Number(record.returnedAmount).toLocaleString("en-IN")} refunded</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <span className="font-semibold text-green-600 text-sm">Rs.{getPaid(record).toLocaleString("en-IN")}</span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <span className="font-bold text-gray-900 text-sm">Rs.{getTotal(record).toLocaleString("en-IN")}</span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            {/* Image(s) */}
                            {images.length > 0 && (
                              <button onClick={() => openMultiImagePreview(images, 0)}
                                className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                                title="View image(s)">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                {images.length > 1 && <span className="ml-0.5">{images.length}</span>}
                              </button>
                            )}
                            {/* Edit */}
                            <button onClick={() => setEditingRecord(record)}
                              className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-amber-600 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors"
                              title="Edit bill">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            {/* Deliver */}
                            {record.status !== "completed" && (
                              <button onClick={() => setDeliveringRecord(record)}
                                className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-green-600 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                                title="Mark as delivered">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                            )}
                            {/* Print */}
                            <button onClick={() => printBill(record)}
                              className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                              title="Print bill">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                              </svg>
                            </button>
                            {/* Delete (admin only) */}
                            {isAdmin && (
                            <button onClick={() => handleDelete(record.id)}
                              className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                              title="Delete bill">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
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

      {/* Image Preview Modal (with multi-image navigation) */}
      {previewImage && previewImages.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => { setPreviewImage(null); setPreviewImages([]); }}
        >
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900">
                Product Image
                {previewImages.length > 1 && (
                  <span className="text-sm font-normal text-gray-400 ml-2">
                    {previewIndex + 1} / {previewImages.length}
                  </span>
                )}
              </h3>
              <div className="flex items-center gap-2">
                {previewImages.length > 1 && (
                  <>
                    <button
                      onClick={() => {
                        const newIdx = (previewIndex - 1 + previewImages.length) % previewImages.length;
                        setPreviewIndex(newIdx);
                        setPreviewImage(previewImages[newIdx]);
                      }}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button
                      onClick={() => {
                        const newIdx = (previewIndex + 1) % previewImages.length;
                        setPreviewIndex(newIdx);
                        setPreviewImage(previewImages[newIdx]);
                      }}
                      className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </>
                )}
                <button
                  onClick={handleDownloadPreviewImage}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                  title="Save image as..."
                >
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                <button
                  onClick={() => { setPreviewImage(null); setPreviewImages([]); }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6">
              <img
                src={previewImage}
                alt="Product"
                className="w-full max-h-[60vh] sm:max-h-[70vh] object-contain rounded-xl bg-gray-50"
              />
            </div>
            {/* Thumbnail strip */}
            {previewImages.length > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 pb-4">
                {previewImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setPreviewIndex(idx); setPreviewImage(img); }}
                    className={`w-12 h-12 rounded-lg border-2 overflow-hidden transition-all ${
                      idx === previewIndex ? "border-indigo-500 shadow-md" : "border-gray-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingRecord && (
        <EditModal
          record={editingRecord}
          onSave={handleEditSave}
          onCancel={() => setEditingRecord(null)}
          loading={editLoading}
        />
      )}

      {/* Delivery Modal */}
      {deliveringRecord && (
        <DeliveryModal
          record={deliveringRecord}
          onSave={handleDeliverySave}
          onCancel={() => setDeliveringRecord(null)}
          loading={deliverLoading}
        />
      )}
    </div>
  );
}
