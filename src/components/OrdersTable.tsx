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
import { formatDay } from "@/lib/date";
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

const formatDate = (dateStr?: string) => formatDay(dateStr);

function getOrderImages(order: OrderRecord): string[] {
  return order.images && order.images.length > 0 ? order.images : [];
}

/* ── Delete confirmation ─────────────────────────────────── */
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
    <Modal
      title="Delete order"
      subtitle={`${order.orderNumber} · ${order.itemName}`}
      onClose={onCancel}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading} className="flex-1">
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={loading} className="flex-1">
            {loading ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              "Delete order"
            )}
          </Button>
        </div>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-slate-600">
        This removes the order permanently. This action cannot be undone.
      </p>
    </Modal>
  );
}

/* ── View order ──────────────────────────────────────────── */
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
  const images = getOrderImages(order);

  return (
    <Modal
      title={`Order ${order.orderNumber}`}
      subtitle={`Created ${formatDay(order.createdAt)}`}
      onClose={onClose}
      maxWidth="max-w-lg"
      headerRight={<Badge label={statusCfg.label} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Close
          </Button>
          <Button variant="primary" onClick={() => onEdit(order)} className="flex-1">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Edit order
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Spare item</p>
          <p className="mt-0.5 text-[14px] font-semibold text-slate-900">{order.itemName}</p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Customer</p>
            <p className="mt-0.5 text-[13px] font-medium text-slate-800">{order.customerName || "—"}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Phone</p>
            <p className="mt-0.5 text-[13px] font-medium text-slate-800">{order.customerNumber || "—"}</p>
          </div>
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Description</p>
          <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-700">{order.description || "—"}</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Ordered", value: formatDate(order.orderedDate), tone: "text-slate-800" },
            { label: "Expected", value: formatDate(order.expectedDeliveryDate), tone: "text-slate-800" },
            { label: "Delivered", value: formatDate(order.deliveredDate), tone: order.deliveredDate ? "text-emerald-600" : "text-slate-800" },
          ].map((d) => (
            <div key={d.label} className="rounded-xl bg-slate-50 p-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">{d.label}</p>
              <p className={`mt-0.5 text-[12px] font-semibold ${d.tone}`}>{d.value}</p>
            </div>
          ))}
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Remarks / notes</p>
          <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-700">{order.remarks || "—"}</p>
        </div>

        <div>
          <p className="text-[10.5px] uppercase tracking-wider text-slate-400">Item image</p>
          {images.length > 0 ? (
            <Button variant="infoSoft" onClick={() => onViewImages(images, 0)} className="mt-1.5">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              View image{images.length > 1 ? `s (${images.length})` : ""}
            </Button>
          ) : (
            <p className="mt-1 text-[13px] text-slate-400">No image attached</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

/* ── Main ────────────────────────────────────────────────── */
export default function OrdersTable() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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

  return (
    <div className="space-y-5">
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

      {preview && (
        <ImageViewerModal
          images={preview.images}
          startIndex={preview.index}
          title="Item image"
          onClose={() => setPreview(null)}
        />
      )}

      {editingOrder && (
        <OrderForm
          key={editingOrder.id}
          order={editingOrder}
          onCancel={() => setEditingOrder(null)}
          onSaved={handleEditSaved}
        />
      )}

      {deletingOrder && (
        <DeleteConfirmModal
          order={deletingOrder}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeletingOrder(null)}
          loading={deleteLoading}
        />
      )}

      {error && (
        <ErrorBanner
          message={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            setReloadKey((k) => k + 1);
          }}
        />
      )}

      {loading ? (
        <LoadingBlock label="Loading orders…" />
      ) : (
        <>
          {/* Status tiles */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <StatTile
                key={opt.value}
                label={opt.label}
                count={orders.filter((o) => (o.status || "pending") === opt.value).length}
                dotClassName={opt.dotColor}
                active={statusFilter === opt.value}
                onClick={() => setStatusFilter(statusFilter === opt.value ? "" : opt.value)}
              />
            ))}
          </div>

          {/* Toolbar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search item, order ID, customer…"
              className="sm:max-w-md sm:flex-1"
            />
            <div className="flex flex-wrap items-center gap-2">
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
              <span className="text-[12.5px] font-medium text-slate-500">
                {filtered.length} order{filtered.length !== 1 ? "s" : ""}
              </span>
              <Link
                href="/orders/new"
                className="ml-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 sm:ml-0"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New order
              </Link>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No orders found"
              description={
                searchTerm || statusFilter
                  ? "Try adjusting your search or filters."
                  : "Create your first spare item order to get started."
              }
              icon={
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              }
              action={
                !searchTerm && !statusFilter ? (
                  <Link
                    href="/orders/new"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add order
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 lg:hidden">
                {filtered.map((order) => {
                  const statusCfg = getOrderStatusConfig(order.status || "pending");
                  const images = getOrderImages(order);
                  return (
                    <article key={order.id} className="app-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-slate-900">{order.itemName}</p>
                          <p className="mt-0.5 font-mono text-[11.5px] text-indigo-500">{order.orderNumber}</p>
                        </div>
                        <Badge label={statusCfg.label} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />
                      </div>

                      <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-slate-500">{order.description || "No description"}</p>

                      <div className="mt-2 flex items-center justify-between text-[12px]">
                        <span className="font-medium text-slate-700">{order.customerName || "No customer"}</span>
                        <span className="text-slate-400">{order.customerNumber || ""}</span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                        <div>
                          <p className="text-[9.5px] uppercase tracking-wider text-slate-400">Ordered</p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-700">{formatDate(order.orderedDate)}</p>
                        </div>
                        <div>
                          <p className="text-[9.5px] uppercase tracking-wider text-slate-400">Expected</p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-700">{formatDate(order.expectedDeliveryDate)}</p>
                        </div>
                        <div>
                          <p className="text-[9.5px] uppercase tracking-wider text-slate-400">Delivered</p>
                          <p className={`mt-0.5 text-[11px] font-semibold ${order.deliveredDate ? "text-emerald-600" : "text-slate-400"}`}>
                            {formatDate(order.deliveredDate)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                        {images.length > 0 && (
                          <Button variant="infoSoft" onClick={() => setPreview({ images, index: 0 })} className="!px-2.5 !py-1.5 !text-[11.5px]">
                            Image{images.length > 1 ? ` (${images.length})` : ""}
                          </Button>
                        )}
                        <Button variant="infoSoft" onClick={() => setViewOrder(order)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                          View
                        </Button>
                        <Button variant="warningSoft" onClick={() => setEditingOrder(order)} className="!px-2.5 !py-1.5 !text-[11.5px]">
                          Edit
                        </Button>
                        {isAdmin && (
                          <Button variant="dangerSoft" onClick={() => setDeletingOrder(order)} className="ml-auto !px-2.5 !py-1.5 !text-[11.5px]" aria-label="Delete order">
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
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
                        {["Order", "Item", "Customer", "Description", "Ordered", "Expected", "Delivered", "Status", "Actions"].map((h, i) => (
                          <th
                            key={h}
                            className={`px-3.5 py-3 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 ${
                              i === 7 || i === 8 ? "text-center" : "text-left"
                            }`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((order) => {
                        const statusCfg = getOrderStatusConfig(order.status || "pending");
                        const images = getOrderImages(order);
                        return (
                          <tr key={order.id} className="transition hover:bg-slate-50/60">
                            <td className="px-3.5 py-3.5">
                              <p className="font-mono text-[12px] font-semibold text-indigo-600">{order.orderNumber}</p>
                            </td>
                            <td className="px-3.5 py-3.5">
                              <p className="max-w-[160px] truncate text-[12.5px] font-medium text-slate-800">{order.itemName}</p>
                            </td>
                            <td className="px-3.5 py-3.5">
                              <p className="max-w-[140px] truncate text-[12.5px] font-medium text-slate-800">{order.customerName || "—"}</p>
                              <p className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">{order.customerNumber || ""}</p>
                            </td>
                            <td className="px-3.5 py-3.5">
                              <p className="max-w-[200px] truncate text-[11.5px] text-slate-500">{order.description || "—"}</p>
                            </td>
                            <td className="px-3.5 py-3.5 whitespace-nowrap text-[11.5px] text-slate-500">{formatDate(order.orderedDate)}</td>
                            <td className="px-3.5 py-3.5 whitespace-nowrap text-[11.5px] text-slate-500">{formatDate(order.expectedDeliveryDate)}</td>
                            <td className={`px-3.5 py-3.5 whitespace-nowrap text-[11.5px] ${order.deliveredDate ? "font-medium text-emerald-600" : "text-slate-400"}`}>
                              {formatDate(order.deliveredDate)}
                            </td>
                            <td className="px-3.5 py-3.5 text-center">
                              <Badge label={statusCfg.label} dotClassName={statusCfg.dotColor} className={`${statusCfg.bgColor} ${statusCfg.color}`} />
                            </td>
                            <td className="px-3.5 py-3.5">
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {images.length > 0 && (
                                  <button onClick={() => setPreview({ images, index: 0 })} title="View image(s)" className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100">
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                  </button>
                                )}
                                <button onClick={() => setViewOrder(order)} title="View order" className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 transition hover:bg-indigo-100">
                                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                </button>
                                <button onClick={() => setEditingOrder(order)} title="Edit order" className="rounded-lg bg-amber-50 p-1.5 text-amber-600 transition hover:bg-amber-100">
                                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                {isAdmin && (
                                  <button onClick={() => setDeletingOrder(order)} title="Delete order" className="rounded-lg bg-red-50 p-1.5 text-red-600 transition hover:bg-red-100">
                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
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
        </>
      )}
    </div>
  );
}
