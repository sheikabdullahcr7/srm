"use client";

import { useState, useEffect } from "react";
import { createBilling, getNextBillNumber } from "@/lib/billing-service";
import { getStaffList, staffLabel, StaffMember } from "@/lib/staff-service";
import { BillingFormData, BillingStatus, BILLING_STATUS_OPTIONS } from "@/types/billing";
import { printBill } from "@/components/PrintableBill";
import BarcodeScanner from "@/components/BarcodeScanner";
import ImageUploadField from "@/components/ImageUploadField";

const today = new Date().toISOString().split("T")[0];

const initialFormData: BillingFormData = {
  billingName: "BL-0000",
  product: "",
  category: "",
  imeiNumber: "",
  description: "",
  customerName: "",
  customerNumber: "",
  advance: 0,
  balance: 0,
  status: "pending",
  startDate: today,
  deliveryDate: "",
  technician: "",
  images: [],
};

export default function BillingForm() {
  const [formData, setFormData] = useState<BillingFormData>(initialFormData);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [billNumber, setBillNumber] = useState("BL-0000");
  const [showScanner, setShowScanner] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Auto-fetch next bill number on mount
  useEffect(() => {
    getNextBillNumber()
      .then((num) => {
        setBillNumber(num);
        setFormData((prev) => ({ ...prev, billingName: num }));
      })
      .catch(() => setBillNumber("BL-0001"));
  }, []);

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

  const totalAmount = formData.advance + formData.balance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const docId = await createBilling(formData);
      setMessage({ type: "success", text: "Bill created successfully! Opening print view..." });

      // Auto-print
      const newRecord = {
        id: docId,
        ...formData,
        totalAmount,
        advance: Number(formData.advance),
        balance: Number(formData.balance),
        status: formData.status || "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      printBill(newRecord);

      // Fetch next bill number
      const nextNum = await getNextBillNumber();
      setBillNumber(nextNum);
      setFormData(() => ({ ...initialFormData, billingName: nextNum, images: [] }));
    } catch (error) {
      console.error("Error creating bill:", error);
      setMessage({ type: "error", text: "Failed to create bill. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-4 sm:p-8">
        <div className="flex items-center gap-3 mb-6 sm:mb-8">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">New Bill</h2>
            <p className="text-sm text-gray-500">Fill in the details below</p>
          </div>
        </div>

        {message && (
          <div
            className={`mb-6 p-4 rounded-xl text-sm font-medium ${
              message.type === "success"
                ? "bg-green-50 text-green-700 border border-green-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Bill Number (auto-generated, read-only) */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Bill Number
            </label>
            <div className="w-full px-4 py-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 font-bold text-lg tracking-wide">
              {billNumber}
            </div>
            <p className="text-xs text-gray-400 mt-1">Auto-generated — cannot be changed</p>
          </div>

          {/* ── Customer Details (FIRST) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="customerName" className="block text-sm font-semibold text-gray-700 mb-2">
                Customer Name
              </label>
              <input
                type="text"
                id="customerName"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                required
                placeholder="Customer name"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label htmlFor="customerNumber" className="block text-sm font-semibold text-gray-700 mb-2">
                Customer Number
              </label>
              <input
                type="tel"
                id="customerNumber"
                name="customerNumber"
                value={formData.customerNumber}
                onChange={handleChange}
                required
                placeholder="Phone number"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Product Name */}
          <div>
            <label htmlFor="product" className="block text-sm font-semibold text-gray-700 mb-2">
              Product Name
            </label>
            <input
              type="text"
              id="product"
              name="product"
              value={formData.product}
              onChange={handleChange}
              required
              placeholder="e.g. Samsung Galaxy S24, LG Washing Machine"
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Category + IMEI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="category" className="block text-sm font-semibold text-gray-700 mb-2">
                Category
              </label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              >
                <option value="">Select category</option>
                <option value="Mobile">Mobile</option>
                <option value="Appliances">Appliances</option>
              </select>
            </div>
            {formData.category === "Mobile" && (
              <div>
                <label htmlFor="imeiNumber" className="block text-sm font-semibold text-gray-700 mb-2">
                  IMEI Number
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    id="imeiNumber"
                    name="imeiNumber"
                    value={formData.imeiNumber}
                    onChange={handleChange}
                    required
                    placeholder="e.g. 123456789012345"
                    maxLength={15}
                    className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    className="px-4 py-3 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-xl transition-colors flex items-center gap-2"
                    title="Scan barcode"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-gray-700 mb-2">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              required
              placeholder="Enter billing description..."
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
            />
          </div>

          {/* Technician — picked from the staff list */}
          <div>
            <label htmlFor="technician" className="block text-sm font-semibold text-gray-700 mb-2">
              Technician <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <select
              id="technician"
              name="technician"
              value={formData.technician || ""}
              onChange={handleChange}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            >
              <option value="">Select technician</option>
              {staff.map((member) => (
                <option key={member.uid} value={staffLabel(member)}>
                  {staffLabel(member)}
                </option>
              ))}
            </select>
            {staff.length === 0 && (
              <p className="text-xs text-gray-400 mt-1">
                No staff found — add staff from the Staff Management page.
              </p>
            )}
          </div>

          {/* Product Image — Single, camera + gallery */}
          <ImageUploadField
            value={formData.images?.[0] ?? null}
            onChange={(dataUrl) =>
              setFormData((prev) => ({ ...prev, images: dataUrl ? [dataUrl] : [] }))
            }
            downloadName={`${formData.billingName || "bill"}_product.jpg`}
            onError={(text) => setMessage({ type: "error", text })}
          />

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-semibold text-gray-700 mb-2">
                Start Date
              </label>
              <input
                type="date"
                id="startDate"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label htmlFor="deliveryDate" className="block text-sm font-semibold text-gray-700 mb-2">
                Delivery Date <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="date"
                id="deliveryDate"
                name="deliveryDate"
                value={formData.deliveryDate}
                onChange={handleChange}
                min={formData.startDate}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="advance" className="block text-sm font-semibold text-gray-700 mb-2">
                Advance Paid (Rs.) <span className="text-gray-400 font-normal">(optional)</span>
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
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label htmlFor="balance" className="block text-sm font-semibold text-gray-700 mb-2">
                Balance Due (Rs.) <span className="text-gray-400 font-normal">(optional)</span>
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
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label htmlFor="status" className="block text-sm font-semibold text-gray-700 mb-2">
              Status
            </label>
            <div className="grid grid-cols-3 gap-3">
              {BILLING_STATUS_OPTIONS.map((option) => {
                const isSelected = formData.status === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, status: option.value as BillingStatus }))}
                    className={`relative flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 text-sm font-semibold transition-all duration-200 ${
                      isSelected
                        ? `${option.bgColor} ${option.color} border-current shadow-sm`
                        : "bg-gray-50 text-gray-500 border-transparent hover:bg-gray-100"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${option.dotColor}`} />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Total / Expense */}
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex justify-between items-center">
            <span className="text-sm font-semibold text-indigo-700">Total / Expense</span>
            <span className="text-2xl font-bold text-indigo-900">Rs. {totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-6 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold rounded-xl shadow-md shadow-indigo-200 transition-all duration-200 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Creating Bill...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create Bill & Print
              </>
            )}
          </button>
        </form>
      </div>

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
    </div>
  );
}
