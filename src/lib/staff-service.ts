import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";

const COLLECTION_NAME = "users";

export interface StaffMember {
  uid: string;
  name: string;
  email: string;
  role: "admin" | "staff";
}

/** Display label for a staff member — falls back to the email when no name is set */
export function staffLabel(member: StaffMember): string {
  return member.name?.trim() || member.email;
}

// Get all staff/admin accounts, sorted by display name
export async function getStaffList(): Promise<StaffMember[]> {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const staff = snapshot.docs.map((doc) => {
    const data = doc.data();
    const email = (data.email as string) || "";
    return {
      uid: doc.id,
      name: (data.name as string) || email.split("@")[0] || "",
      email,
      role: (data.role as "admin" | "staff") || "staff",
    } as StaffMember;
  });
  staff.sort((a, b) => staffLabel(a).localeCompare(staffLabel(b)));
  return staff;
}
