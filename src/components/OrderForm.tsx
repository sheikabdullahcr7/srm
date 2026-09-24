"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createOrder, updateOrder, getNextOrderNumber } from "@/lib/order-service";
import ImageUploadField from "@/components/ImageUploadField";
import {
  OrderRecord,
  OrderFormData,
  OrderFormErrors,
  OrderStatus,
  ORDER_STATUS_OPTIONS,
  getInitialOrderFormData,
  orderRecordToFormData,
  validateOrder,
} from "@/types/order";

const today = () => new Date().toISOString().split("T")[0];

interface OrderFormProps {
  /** When provided, the form renders as an edit modal for this order. */
  order?: OrderRecord | null;
  /** Close the edit modal without saving. */
  onCancel?: () => void;
  /** Called after a successful save with the saved record. */
  onSaved?: (order: OrderRecord) => void;
}

export default function OrderForm({ order, onCancel, onSaved }: OrderFormProps) {
  const isEdit = !!order;
  const [form, setForm] = useState<OrderFormData>(() =>
    order ? orderRecordToFormData(order) : getInitialOrderFormData()
  );
  const [errors, setErrors] = useState<OrderFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [nextOrderNumber, setNextOrderNumber] = useState("OR-0001");

  // Pre-fetch the next order number for the create form
  useEffect(() => {
    if (isEdit) return;
    getNextOrderNumber()
      .then(setNextOrderNumber)
      .catch(() => {});
  }, [isEdit]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  /** Status rules: Delivered requires a date; entering a date forces Delivered. */
  const handleStatusChange = (status: OrderStatus) => {
    const next = { ...form, status };
    if (status === "delivered" && !next.deliveredDate) {
      next.deliveredDate = today();
    } else if (status !== "delivered") {
      // Only a delivered item may carry a delivered date
      next.deliveredDate = "";
    }
    setForm(next);
  };

  const handleDeliveredDateChange = (value: string) => {
    const next = { ...form, deliveredDate: value };
    if (value) {
      next.status = "delivered";
    } else if (next.status === "delivered") {
      next.status = "ordered";
    }
    setForm(next);
  };

  const handleSubmit = async () => {
    const { valid, errors: errs } = validateOrder(form);
    setErrors(errs);
    if (!valid) return;

    setLoading(true);
    setMessage(null);
    try {
      if (isEdit && order) {
        await updateOrder(order.id, form);
        const updated: OrderRecord = { ...order, ...form, updatedAt: new Date().toISOString() };
        setMessage({ type: "success", text: "Order updated successfully." });
        onSaved?.(updated);
      } else {
        const id = await createOrder(form);
        const created: OrderRecord = {
          id,
          orderNumber: nextOrderNumber,
          ...form,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setMessage({ type: "success", text: `Order ${nextOrderNumber} created successfully!` });
        onSaved?.(created);

        // Reset the form so another order can be added
        const next = await getNextOrderNumber();
        setNextOrderNumber(next);
        setForm(getInitialOrderFormData());
        setErrors({});
      }
    } catch (error) {
      console.error("Error saving order:", error);
      setMessage({
        type: "error",
        text: isEdit ? "Failed to update the order. Please try again." : "Failed to create the order. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (field: keyof OrderFormErrors | "") =>
    `w-full px-3 py-2 bg-gray-50 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none ${
      field && errors[field] ? "border-red-300" : "border-gray-200"
    }`;

  const fields = (
    <div className="space-y-4">
      {/* Customer details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Customer Name <span className="text-gray-400">(optional)</span>
          </label>
          <input
            name="customerName"
            value={form.customerName}
            onChange={handleChange}
            placeholder="e.g. Rahul Sharma"
            className={inputClass("")}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Phone Number <span className="text-gray-400">(optional)</span>
          </label>
          <input
            type="tel"
            name="customerNumber"
            value={form.customerNumber}
            onChange={handleChange}
            placeholder="e.g. 9876543210"
            className={inputClass("")}
          />
        </div>
      </div>

      {/* Item name */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Spare Item Name <span className="text-red-500">*</span>
        </label>
        <input
          name="itemName"
          value={form.itemName}
          onChange={handleChange}
          placeholder="e.g. Display screen, Battery, Charger..."
          className={inputClass("itemName")}
        />
        {errors.itemName && <p className="text-xs text-red-600 mt-1">{errors.itemName}</p>}
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Description <span className="text-red-500">*</span>
        </label>
        <textarea
          name="description"
          value={form.description}
          onChange={handleChange}
          rows={3}
          placeholder="Detailed description or notes about the item"
          className={`${inputClass("description")} resize-none`}
        />
        {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description}</p>}
      </div>

      {/* Ordered date */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Ordered Date <span className="text-red-500">*</span>
        </label>
        <input
          type="date"
          name="orderedDate"
          value={form.orderedDate}
          onChange={handleChange}
          className={inputClass("orderedDate")}
        />
        {errors.orderedDate && <p className="text-xs text-red-600 mt-1">{errors.orderedDate}</p>}
      </div>

      {/* Expected delivery date */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Expected Delivery Date <span className="text-gray-400">(optional)</span>
        </label>
        <input
          type="date"
          name="expectedDeliveryDate"
          value={form.expectedDeliveryDate}
          onChange={handleChange}
          className={inputClass("expectedDeliveryDate")}
        />
        {errors.expectedDeliveryDate && (
          <p className="text-xs text-red-600 mt-1">{errors.expectedDeliveryDate}</p>
        )}
      </div>

      {/* Delivered date */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Delivered Date <span className="text-gray-400">(only when delivered)</span>
        </label>
        <input
          type="date"
          name="deliveredDate"
          value={form.deliveredDate}
          onChange={(e) => handleDeliveredDateChange(e.target.value)}
          className={inputClass("deliveredDate")}
        />
        {errors.deliveredDate && <p className="text-xs text-red-600 mt-1">{errors.deliveredDate}</p>}
      </div>

      {/* Status */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Status
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ORDER_STATUS_OPTIONS.map((opt) => {
            const sel = form.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleStatusChange(opt.value)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border-2 text-xs font-semibold transition-all ${
                  sel ? `${opt.bgColor} ${opt.color} border-current` : "bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${opt.dotColor}`} />
                {opt.label}
              </button>
            );
          })}
        </div>
        {form.status === "delivered" && (
          <p className="text-[11px] text-green-600 mt-1">
            Status is automatically Delivered because a delivered date is set.
          </p>
        )}
      </div>

      {/* Remarks */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Remarks / Notes <span className="text-gray-400">(optional)</span>
        </label>
        <textarea
          name="remarks"
          value={form.remarks}
          onChange={handleChange}
          rows={2}
          placeholder="Any additional information"
          className={`${inputClass("")} resize-none`}
        />
      </div>

      {/* Item Image — camera + gallery, compressed like billing */}
      <ImageUploadField
        value={form.images?.[0] ?? null}
        onChange={(dataUrl) =>
          setForm((prev) => ({ ...prev, images: dataUrl ? [dataUrl] : [] }))
        }
        label="Item Image"
        downloadName={`${form.itemName || "order"}_image.jpg`}
        onError={(text) => setMessage({ type: "error", text })}
      />
    </div>
  );

  /* ── Edit mode: modal overlay ── */
  if (isEdit && order) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Edit Order</h3>
              <p className="text-xs text-gray-400">{order.orderNumber} • {order.itemName}</p>
            </div>
            <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="px-6 py-4">
            {message && (
              <div className={`mb-4 p-3 rounded-xl text-sm font-medium border ${message.type === "success" ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                {message.text}
              </div>
            )}
            {fields}
          </div>

          <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex gap-3 rounded-b-2xl">
            <button onClick={onCancel} disabled={loading}
              className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors disabled:opacity-50 text-sm">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={loading}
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

  /* ── Create mode: full page card ── */
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Order Details</h2>
          <p className="text-xs text-gray-400 mt-0.5">Fields marked with * are required</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-gray-400 uppercase tracking-wider">Order ID</p>
          <p className="text-sm font-bold text-indigo-600">{nextOrderNumber}</p>
        </div>
      </div>

      {message && (
        <div className={`mb-5 p-3 rounded-xl text-sm font-medium border ${
          message.type === "success"
            ? "bg-green-50 text-green-700 border-green-200"
            : "bg-red-50 text-red-700 border-red-200"
        }`}>
          {message.text}
          {message.type === "success" && (
            <Link href="/orders" className="ml-1 underline font-semibold">
              View all orders →
            </Link>
          )}
        </div>
      )}

      {fields}

      <div className="mt-6 flex gap-3">
        <Link
          href="/orders"
          className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors text-sm text-center"
        >
          Cancel
        </Link>
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
        >
          {loading ? (
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          )}
          {loading ? "Creating..." : "Create Order"}
        </button>
      </div>
    </div>
  );
}