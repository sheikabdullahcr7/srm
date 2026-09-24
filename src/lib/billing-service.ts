import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  getCountFromServer,
} from "firebase/firestore";
import { db } from "./firebase";
import { BillingRecord, BillingFormData, BillingStatus } from "@/types/billing";

const COLLECTION_NAME = "billings";

// Get next auto-generated bill number: BL-001, BL-002, ...
export async function getNextBillNumber(): Promise<string> {
  const snapshot = await getCountFromServer(collection(db, COLLECTION_NAME));
  const count = snapshot.data().count;
  return `BL-${String(count + 1).padStart(4, "0")}`;
}

// Create a new billing record
export async function createBilling(data: BillingFormData): Promise<string> {
  const totalAmount = data.advance + data.balance;
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    totalAmount,
    advance: Number(data.advance),
    balance: Number(data.balance),
    status: data.status || "pending",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return docRef.id;
}

// Get all billing records
export async function getAllBillings(): Promise<BillingRecord[]> {
  const q = query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as BillingRecord[];
}

// Update a billing record
export async function updateBilling(
  id: string,
  data: Partial<BillingFormData>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const updates: Record<string, unknown> = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await updateDoc(docRef, updates);
}

// Update status (and optionally balance) of a billing record
export async function updateBillingStatus(
  id: string,
  status: BillingStatus,
  balance?: number
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const updates: Record<string, unknown> = {
    status,
    updatedAt: new Date().toISOString(),
  };
  if (balance !== undefined) {
    updates.balance = Number(balance);
  }
  await updateDoc(docRef, updates);
}

// Delete a billing record
export async function deleteBilling(id: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}
