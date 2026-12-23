import { todayISO } from "@/lib/date";

export type OrderStatus = "pending" | "ordered" | "delivered" | "cancelled";

export const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string; color: string; bgColor: string; dotColor: string }[] = [
  { value: "pending", label: "Pending", color: "text-amber-700", bgColor: "bg-amber-50 border-amber-200", dotColor: "bg-amber-500" },
  { value: "ordered", label: "Ordered", color: "text-blue-700", bgColor: "bg-blue-50 border-blue-200", dotColor: "bg-blue-500" },
  { value: "delivered", label: "Delivered", color: "text-green-700", bgColor: "bg-green-50 border-green-200", dotColor: "bg-green-500" },
  { value: "cancelled", label: "Cancelled", color: "text-red-700", bgColor: "bg-red-50 border-red-200", dotColor: "bg-red-500" },
];

export function getOrderStatusConfig(status: OrderStatus) {
  return ORDER_STATUS_OPTIONS.find((o) => o.value === status) || ORDER_STATUS_OPTIONS[0];
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  itemName: string;
  customerName: string;
  customerNumber: string;
  description: string;
  orderedDate: string;
  expectedDeliveryDate: string;
  deliveredDate: string;
  status: OrderStatus;
  remarks: string;
  images?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderFormData {
  itemName: string;
  customerName: string;
  customerNumber: string;
  description: string;
  orderedDate: string;
  expectedDeliveryDate: string;
  deliveredDate: string;
  status: OrderStatus;
  remarks: string;
  images?: string[];
}

/** Validation errors keyed by field name (only fields with errors are present) */
export interface OrderFormErrors {
  itemName?: string;
  description?: string;
  orderedDate?: string;
  expectedDeliveryDate?: string;
  deliveredDate?: string;
  status?: string;
}

/** Client-side validation shared by add and edit forms */
export function validateOrder(
  form: OrderFormData,
  currentOrderId?: string
): { valid: boolean; errors: OrderFormErrors } {
  const errors: OrderFormErrors = {};

  if (!form.itemName.trim()) {
    errors.itemName = "Spare item name is required";
  }

  if (!form.orderedDate) {
    errors.orderedDate = "Ordered date is required";
  } else if (Number.isNaN(new Date(form.orderedDate).getTime())) {
    errors.orderedDate = "Invalid ordered date";
  }

  if (form.expectedDeliveryDate) {
    if (Number.isNaN(new Date(form.expectedDeliveryDate).getTime())) {
      errors.expectedDeliveryDate = "Invalid expected delivery date";
    } else if (form.orderedDate && form.expectedDeliveryDate < form.orderedDate) {
      errors.expectedDeliveryDate = "Expected delivery date can't be before the ordered date";
    }
  }

  if (form.deliveredDate) {
    if (Number.isNaN(new Date(form.deliveredDate).getTime())) {
      errors.deliveredDate = "Invalid delivered date";
    } else if (form.orderedDate && form.deliveredDate < form.orderedDate) {
      errors.deliveredDate = "Delivered date can't be earlier than the ordered date";
    } else if (form.status !== "delivered") {
      errors.deliveredDate = "Delivered date can only be set when status is Delivered";
    }
  }

  if (form.status === "delivered" && !form.deliveredDate) {
    errors.deliveredDate = "Delivered date is required when status is Delivered";
  }

  void currentOrderId; // reserved for future cross-order checks
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Default form state — new orders start as Pending with today's date */
export function getInitialOrderFormData(): OrderFormData {
  return {
    itemName: "",
    customerName: "",
    customerNumber: "",
    description: "",
    orderedDate: todayISO(),
    expectedDeliveryDate: "",
    deliveredDate: "",
    status: "pending",
    remarks: "",
    images: [],
  };
}

/** Build an OrderFormData from an existing record (for the edit form) */
export function orderRecordToFormData(record: OrderRecord): OrderFormData {
  return {
    itemName: record.itemName || "",
    customerName: record.customerName || "",
    customerNumber: record.customerNumber || "",
    description: record.description || "",
    orderedDate: record.orderedDate || "",
    expectedDeliveryDate: record.expectedDeliveryDate || "",
    deliveredDate: record.deliveredDate || "",
    status: (record.status || "pending") as OrderStatus,
    remarks: record.remarks || "",
    images: record.images || [],
  };
}
