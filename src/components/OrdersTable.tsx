"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAllOrders, deleteOrder } from "@/lib/order-service";
import { useAuth } from "@/lib/auth-context";
import {
  OrderRecord,
  OrderStatus,
  ORDER_STATUS_OPTIONS,
  getOrderStatusConfig,
} from "@/types/order";
import OrderForm from "./OrderForm";
import ImageViewerModal from "./ImageViewerModal";

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/* ── Helper: images attached to an order ── */
function getOrderImages(order: OrderRecord): string[] {
  return order.images && order.images.length > 0 ? order.images : [];
}

/* ── Delete Confirmation Modal ────────────────────────── */
function DeleteConfirmModal({
  order,
  onConfirm,
  onCancel,
  loading,
}: {
  order: OrderRecord;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Delete Order</h3>
          <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm truncate">{order.itemName}</p>
            <p className="text-xs text-gray-400">{order.orderNumber}</p>
          </div>
        </div>

        <p className="text-sm text-gray-500 mb-5">
          Are you sure you want to delete this order? This action cannot be undone.
        </p>

        <div className="flex gap-3">
          <button onClick={onCancel} disabled={loading}
            className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition-colors disabled:opacity-50">
            Cancel
          </button>
          <button onClick={onConfirm} disabled={loading}
            className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl shadow-md text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            )}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── View Order Modal ─────────────────────────────────── */
function ViewOrderModal({
  order,
  onEdit,
  onClose,
  onViewImages,
}: {
  order: OrderRecord;
  onEdit: (order: OrderRecord) => void;
  onClose: () => void;
  onViewImages: (images: string[], index: number) => void;
}) {
  const statusCfg = getOrderStatusConfig(order.status || "pending");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Order {order.orderNumber}</h3>
            <p className="text-xs text-gray-400">Created {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${statusCfg.bgColor} ${statusCfg.color}`}>
              <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`} />
              {statusCfg.label}
            </span>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Item */}
          <div>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Spare Item</p>
            <p className="font-semibold text-gray-900">{order.itemName}</p>
          </div>

          {/* Customer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-[10px] text-gray-400 uppercase">Customer</p>
              <p className="text-sm font-semibold text-gray-900">{order.customerName || "—"}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-[10px] text-gray-400 uppercase">Phone</p>
              <p className="text-sm font-semibold text-gray-900">{order.customerNumber || "—"}</p>
            </div>
          </div>

          {/* Description */}
          <div>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Description</p>
            <p className="text-sm text-gray-700 whitespace-pre-line">{order.description || "—"}</p>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-[10px] text-gray-400 uppercase">Ordered</p>
              <p className="text-sm font-semibold text-gray-900">{formatDate(order.orderedDate)}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-[10px] text-gray-400 uppercase">Expected</p>
              <p className="text-sm font-semibold text-gray-900">{formatDate(order.expectedDeliveryDate)}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-[10px] text-gray-400 uppercase">Delivered</p>
              <p className={`text-sm font-semibold ${order.deliveredDate ? "text-green-600" : "text-gray-900"}`}>
                {formatDate(order.deliveredDate)}
              </p>
            </div>
          </div>

          {/* Remarks */}
          <div>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Remarks / Notes</p>
            <p className="text-sm text-gray-700 whitespace-pre-line">{order.remarks || "—"}</p>
          </div>

          {/* Item image */}
          <div>
            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Item Image</p>
            {getOrderImages(order).length > 0 ? (
              <button
                type="button"
                onClick={() => onViewImages(getOrderImages(order), 0)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                View Image{getOrderImages(order).length > 1 ? `s (${getOrderImages(order).length})` : ""}
              </button>
            ) : (
              <p className="text-sm text-gray-400">No image attached</p>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex gap-3 rounded-b-2xl">
          <button onClick={onClose}
            className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-colors text-sm">
            Close
          </button>
          <button onClick={() => onEdit(order)}
            className="flex-1 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit Order
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Component ──────────────────────────────────── */
export default function OrdersTable() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  // Modal state
  const [viewOrder, setViewOrder] = useState<OrderRecord | null>(null);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<OrderRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [preview, setPreview] = useState<{ images: string[]; index: number } | null>(null);

  useEffect(() => {
    async function fetchOrders() {
      try {
        const data = await getAllOrders();
        setOrders(data);
      } catch (err) {
        console.error("Error fetching orders:", err);
        setError("Failed to load orders. Please check your connection and try again.");
      } finally {
        setLoading(false);
      }
    }
    fetchOrders();
  }, [reloadKey]);

  const handleDeleteConfirm = async () => {
    if (!deletingOrder) return;
    setDeleteLoading(true);
    try {
      await deleteOrder(deletingOrder.id);
      setOrders((prev) => prev.filter((o) => o.id !== deletingOrder.id));
      setDeletingOrder(null);
    } catch (err) {
      console.error("Error deleting order:", err);
      alert("Failed to delete the order.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleEditSaved = (updated: OrderRecord) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setEditingOrder(null);
    setViewOrder(null);
  };

  // Search + status filter + sort by ordered date
  const term = searchTerm.trim().toLowerCase();
  const filtered = orders
    .filter((o) => {
      const matchesSearch =
        !term ||
        (o.itemName || "").toLowerCase().includes(term) ||
        (o.orderNumber || "").toLowerCase().includes(term) ||
        (o.customerName || "").toLowerCase().includes(term) ||
        (o.customerNumber || "").toLowerCase().includes(term);
      const matchesStatus = !statusFilter || o.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const cmp = (a.orderedDate || "").localeCompare(b.orderedDate || "");
      return sortDir === "asc" ? cmp : -cmp;
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="font-medium">Loading orders...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* View Modal */}
      {viewOrder && (
        <ViewOrderModal
          order={viewOrder}
          onEdit={(o) => {
            setViewOrder(null);
            setEditingOrder(o);
          }}
          onClose={() => setViewOrder(null)}
          onViewImages={(images, index) => setPreview({ images, index })}
        />
      )}

      {/* Image Viewer */}
      {preview && (
        <ImageViewerModal
          images={preview.images}
          startIndex={preview.index}
          title="Item Image"
          onClose={() => setPreview(null)}
        />
      )}

      {/* Edit Modal */}
      {editingOrder && (
        <OrderForm
          key={editingOrder.id}
          order={editingOrder}
          onCancel={() => setEditingOrder(null)}
          onSaved={handleEditSaved}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingOrder && (
        <DeleteConfirmModal
          order={deletingOrder}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeletingOrder(null)}
          loading={deleteLoading}
        />
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6 text-red-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm font-medium text-red-700">{error}</p>
          </div>
          <button
            onClick={() => {
              setLoading(true);
              setError(null);
              setReloadKey((k) => k + 1);
            }}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
        {ORDER_STATUS_OPTIONS.map((opt) => {
          const count = orders.filter((o) => (o.status || "pending") === opt.value).length;
          const isSelected = statusFilter === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setStatusFilter(isSelected ? "" : opt.value)}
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

      {/* Search, Filter, Sort & Add */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by item name or order ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "" | OrderStatus)}
          className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All statuses</option>
          {ORDER_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <button
          onClick={() => setSortDir(sortDir === "desc" ? "asc" : "desc")}
          className="inline-flex items-center gap-2 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          title="Toggle sort order"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sortDir === "desc" ? "M19 14l-7 7m0 0l-7-7m7 7V3" : "M5 10l7-7m0 0l7 7m-7-7v18"} />
          </svg>
          <span className="hidden sm:inline">Ordered {sortDir === "desc" ? "Newest" : "Oldest"}</span>
          <span className="sm:hidden">{sortDir === "desc" ? "Newest" : "Oldest"}</span>
        </button>

        <span className="text-sm text-gray-500 font-medium shrink-0">
          {filtered.length} order{filtered.length !== 1 ? "s" : ""}
        </span>

        <Link
          href="/orders/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">New Order</span>
          <span className="sm:hidden">New</span>
        </Link>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 sm:p-16 text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-1">No orders found</h3>
          <p className="text-gray-500 text-sm mb-5">
            {searchTerm || statusFilter
              ? "Try adjusting your search or filters"
              : "Create your first spare item order to get started"}
          </p>
          {!searchTerm && !statusFilter && (
            <Link
              href="/orders/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Order
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* ── Mobile Cards (visible < md) ── */}
          <div className="md:hidden space-y-3">
            {filtered.map((order) => {
              const statusCfg = getOrderStatusConfig(order.status || "pending");
              const images = getOrderImages(order);
              return (
                <div key={order.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 text-sm truncate">{order.itemName}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{order.orderNumber}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 ml-2 ${statusCfg.bgColor} ${statusCfg.color}`}>
                      <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`} />
                      {statusCfg.label}
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-gray-500 line-clamp-2">{order.description || "No description"}</p>

                  {/* Customer */}
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{order.customerName || "No customer name"}</span>
                    <span>{order.customerNumber || "No phone number"}</span>
                  </div>

                  {/* Dates */}
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>Ordered: <span className="font-medium text-gray-600">{formatDate(order.orderedDate)}</span></span>
                    <span>
                      {order.deliveredDate ? (
                        <span className="text-green-600 font-medium">Delivered: {formatDate(order.deliveredDate)}</span>
                      ) : (
                        <span>Expected: {formatDate(order.expectedDeliveryDate)}</span>
                      )}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 flex-wrap">
                    {images.length > 0 && (
                      <button
                        onClick={() => setPreview({ images, index: 0 })}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        Image{images.length > 1 ? `s (${images.length})` : ""}
                      </button>
                    )}
                    <button
                      onClick={() => setViewOrder(order)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      View
                    </button>
                    <button
                      onClick={() => setEditingOrder(order)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-600 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => setDeletingOrder(order)}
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
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Order ID</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Item</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Ordered</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Expected</th>
                    <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Delivered</th>
                    <th className="text-center px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-center px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((order) => {
                    const statusCfg = getOrderStatusConfig(order.status || "pending");
                    const images = getOrderImages(order);
                    return (
                      <tr key={order.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-4">
                          <p className="font-mono text-xs font-semibold text-indigo-600">{order.orderNumber}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-gray-900 text-sm">{order.itemName}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-medium text-gray-900">{order.customerName || "—"}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{order.customerNumber || "—"}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs text-gray-500 max-w-[220px] truncate">{order.description || "—"}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs text-gray-500">{formatDate(order.orderedDate)}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs text-gray-500">{formatDate(order.expectedDeliveryDate)}</p>
                        </td>
                        <td className="px-4 py-4">
                          <p className={`text-xs ${order.deliveredDate ? "text-green-600 font-medium" : "text-gray-500"}`}>
                            {formatDate(order.deliveredDate)}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold border ${statusCfg.bgColor} ${statusCfg.color}`}>
                            <span className={`w-2 h-2 rounded-full ${statusCfg.dotColor}`} />
                            {statusCfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            {images.length > 0 && (
                              <button
                                onClick={() => setPreview({ images, index: 0 })}
                                className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                                title="View image(s)"
                              >
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                                {images.length > 1 && <span className="ml-0.5">{images.length}</span>}
                              </button>
                            )}
                            <button
                              onClick={() => setViewOrder(order)}
                              className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                              title="View order"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => setEditingOrder(order)}
                              className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-amber-600 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors"
                              title="Edit order"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            {isAdmin && (
                              <button
                                onClick={() => setDeletingOrder(order)}
                                className="inline-flex items-center px-2 py-1 text-[10px] font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                                title="Delete order"
                              >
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
    </div>
  );
}