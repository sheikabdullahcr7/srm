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
  getCountFromServer,
} from "firebase/firestore";
import { db } from "./firebase";
import { OrderRecord, OrderFormData, OrderStatus } from "@/types/order";

const COLLECTION_NAME = "orders";

// Get next auto-generated order number: OR-001, OR-002, ...
export async function getNextOrderNumber(): Promise<string> {
  const snapshot = await getCountFromServer(collection(db, COLLECTION_NAME));
  const count = snapshot.data().count;
  return `OR-${String(count + 1).padStart(4, "0")}`;
}

// Create a new order record
export async function createOrder(data: OrderFormData): Promise<string> {
  const orderNumber = await getNextOrderNumber();
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    orderNumber,
    status: (data.status || "pending") as OrderStatus,
    createdAt: now,
    updatedAt: now,
  });
  return docRef.id;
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
