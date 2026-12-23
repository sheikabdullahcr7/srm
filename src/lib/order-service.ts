import {
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "./firebase";
import { OrderRecord, OrderFormData, OrderStatus } from "@/types/order";

const COLLECTION_NAME = "orders";
const NUMBER_PREFIX = "OR-";

/**
 * Every order number already in use, plus the highest numeric suffix. Read
 * instead of counted: a count-derived number is only unique while nothing is
 * ever deleted, so deleting OR-0002 of three orders would hand out OR-0003 again.
 */
async function readOrderNumbers(): Promise<{ numbers: Set<string>; highest: number }> {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const numbers = new Set<string>();
  let highest = 0;

  snapshot.forEach((snap) => {
    const name = String(snap.data().orderNumber ?? "").trim();
    if (!name) return;
    numbers.add(name);
    const match = /^OR-(\d+)$/.exec(name);
    if (match) highest = Math.max(highest, Number(match[1]));
  });

  return { numbers, highest };
}

function orderNumber(value: number): string {
  return `${NUMBER_PREFIX}${String(value).padStart(4, "0")}`;
}

// Get next auto-generated order number: OR-0001, OR-0002, ...
export async function getNextOrderNumber(): Promise<string> {
  const { highest } = await readOrderNumbers();
  return orderNumber(highest + 1);
}

/**
 * Create a new order, assigning the number here so the number the caller shows
 * the operator is the number that was actually stored — and never a duplicate.
 */
export async function createOrder(
  data: OrderFormData,
  preferredNumber?: string
): Promise<{ id: string; orderNumber: string }> {
  const { numbers, highest } = await readOrderNumbers();
  const wanted = String(preferredNumber ?? "").trim();

  let orderNumberValue = wanted && !numbers.has(wanted) ? wanted : "";
  if (!orderNumberValue) {
    let next = highest + 1;
    while (numbers.has(orderNumber(next))) next += 1;
    orderNumberValue = orderNumber(next);
  }

  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    orderNumber: orderNumberValue,
    status: (data.status || "pending") as OrderStatus,
    createdAt: now,
    updatedAt: now,
  });
  return { id: docRef.id, orderNumber: orderNumberValue };
}

// Get all order records
export async function getAllOrders(): Promise<OrderRecord[]> {
  const q = query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as OrderRecord[];
}

// Get a single order record by id
export async function getOrder(id: string): Promise<OrderRecord | null> {
  const snapshot = await getDoc(doc(db, COLLECTION_NAME, id));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as OrderRecord;
}

// Update an order record
export async function updateOrder(
  id: string,
  data: Partial<OrderFormData>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const updates: Record<string, unknown> = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await updateDoc(docRef, updates);
}

// Update status (and optionally delivered date) of an order record
export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  deliveredDate?: string
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const updates: Record<string, unknown> = {
    status,
    updatedAt: new Date().toISOString(),
  };
  if (deliveredDate !== undefined) {
    updates.deliveredDate = deliveredDate;
  }
  await updateDoc(docRef, updates);
}

// Delete an order record
export async function deleteOrder(id: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}
