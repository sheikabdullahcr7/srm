import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "./firebase";
import { BillingRecord, BillingFormData, BillingStatus } from "@/types/billing";

const COLLECTION_NAME = "billings";
const NUMBER_PREFIX = "BL-";

/** Thrown when a manually typed bill number is already used by another bill. */
export class BillNumberTakenError extends Error {
  billNumber: string;

  constructor(billNumber: string) {
    super(`Bill number ${billNumber} is already in use.`);
    this.name = "BillNumberTakenError";
    this.billNumber = billNumber;
  }
}

/** Trimmed, with inner whitespace collapsed; empty when nothing usable was typed. */
export function normalizeBillNumber(value: string | null | undefined): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Numeric part of BL-0007, "bl-7", "0007" or plain "7". Returns null for
 * free-form numbers such as "2026/A-14" that carry no sequence.
 */
function parseBillSequence(name: string): number | null {
  const match = /^(?:BL[-\s]?)?0*(\d+)$/i.exec(name);
  return match ? Number(match[1]) : null;
}

/**
 * Every bill number already in use, plus the highest numeric suffix.
 *
 * The list is read instead of the count because a count-derived number is only
 * unique while nothing is ever deleted: delete BL-0003 out of four bills and
 * the next count-based number is BL-0004, which already exists. Numbers are
 * compared case-insensitively so "bl-0007" cannot shadow "BL-0007".
 */
async function readBillNumbers(): Promise<{ numbers: Set<string>; highest: number }> {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const numbers = new Set<string>();
  let highest = 0;

  snapshot.forEach((snap) => {
    const name = normalizeBillNumber(snap.data().billingName);
    if (!name) return;
    numbers.add(name.toUpperCase());
    const sequence = parseBillSequence(name);
    if (sequence !== null) highest = Math.max(highest, sequence);
  });

  return { numbers, highest };
}

function billNumber(value: number): string {
  return `${NUMBER_PREFIX}${String(value).padStart(4, "0")}`;
}

// Get next auto-generated bill number: BL-0001, BL-0002, ...
export async function getNextBillNumber(): Promise<string> {
  const { highest } = await readBillNumbers();
  return billNumber(highest + 1);
}

/** True when the typed bill number is free (an empty value counts as free). */
export async function isBillNumberAvailable(billNo: string): Promise<boolean> {
  const wanted = normalizeBillNumber(billNo);
  if (!wanted) return true;
  const { numbers } = await readBillNumbers();
  return !numbers.has(wanted.toUpperCase());
}

/**
 * Keep the number the operator saw on screen, unless it has been taken since
 * (another tab, another device) — then fall forward to the first free number
 * so two bills can never share one.
 */
async function resolveBillNumber(preferred: string): Promise<string> {
  const { numbers, highest } = await readBillNumbers();
  const wanted = normalizeBillNumber(preferred);
  if (wanted && !numbers.has(wanted.toUpperCase())) return wanted;

  let next = highest + 1;
  while (numbers.has(billNumber(next).toUpperCase())) next += 1;
  return billNumber(next);
}

/**
 * Create a new billing record.
 *
 * `manualNumber` is set when the operator typed the number themselves: that
 * exact number is stored, or a `BillNumberTakenError` is thrown if another bill
 * already uses it (silently renumbering a hand-written bill would disagree with
 * the paper copy). Otherwise the automatic sequence continues, and a blank
 * manual entry also falls back to the automatic number.
 */
export async function createBilling(
  data: BillingFormData,
  options: { manualNumber?: boolean } = {}
): Promise<{ id: string; billingName: string }> {
  const wanted = normalizeBillNumber(data.billingName);
  let billingName: string;

  if (options.manualNumber) {
    if (wanted) {
      if (!(await isBillNumberAvailable(wanted))) {
        throw new BillNumberTakenError(wanted);
      }
      billingName = wanted;
    } else {
      billingName = await resolveBillNumber("");
    }
  } else {
    billingName = await resolveBillNumber(wanted);
  }

  const totalAmount = Number(data.advance || 0) + Number(data.balance || 0);
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    billingName,
    totalAmount,
    advance: Number(data.advance),
    balance: Number(data.balance),
    status: data.status || "pending",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return { id: docRef.id, billingName };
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
