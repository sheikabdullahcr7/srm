"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, UserRole } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import {
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

interface StaffUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export default function AdminPage() {
  const { isAdmin, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState("");
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.replace("/status");
    }
  }, [authLoading, isAdmin, router]);

  async function fetchUsers() {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "users"));
      const users: StaffUser[] = [];
      snap.forEach((d) => {
        const data = d.data();
        users.push({
          uid: d.id,
          name: data.name || "",
          email: data.email || "",
          role: (data.role as UserRole) || "staff",
          createdAt: data.createdAt,
        });
      });
      users.sort((a, b) => (a.role === "admin" ? -1 : b.role === "admin" ? 1 : 0));
      setStaffList(users);
    } catch (err) {
      console.error("Error fetching users:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) fetchUsers();
  }, [isAdmin]);

  async function handleRoleChange(uid: string, newRole: UserRole) {
    setUpdatingUid(uid);
    try {
      await updateDoc(doc(db, "users", uid), { role: newRole });
      setStaffList((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, role: newRole } : u))
      );
    } catch (err) {
      console.error("Error updating role:", err);
    } finally {
      setUpdatingUid(null);
    }
  }

  async function handleDelete(uid: string) {
    if (uid === user?.uid) {
      alert("You cannot delete your own account!");
      return;
    }
    if (!confirm("Are you sure you want to remove this user?")) return;
    setUpdatingUid(uid);
    try {
      await deleteDoc(doc(db, "users", uid));
      setStaffList((prev) => prev.filter((u) => u.uid !== uid));
    } catch (err) {
      console.error("Error deleting user:", err);
    } finally {
      setUpdatingUid(null);
    }
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    setAddError("");
    if (!newName.trim()) {
      setAddError("Name is required");
      return;
    }
    if (!newEmail.trim()) {
      setAddError("Email is required");
      return;
    }
    if (!newPassword.trim() || newPassword.length < 6) {
      setAddError("Password must be at least 6 characters");
      return;
    }

    setAddLoading(true);
    try {
      // Use Firebase Auth REST API to create the user
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=AIzaSyBRT0JATujqeQi3KmqzwZr2PKq4B1GI_Ug`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: newEmail.trim(),
            password: newPassword,
            returnSecureToken: true,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error?.message || "Failed to create account");
        setAddLoading(false);
        return;
      }

      // Create Firestore user doc with staff role
      await setDoc(doc(db, "users", data.localId), {
        name: newName.trim(),
        email: newEmail.trim(),
        role: "staff",
        createdAt: new Date().toISOString(),
      });

      setStaffList((prev) => [
        ...prev,
        {
          uid: data.localId,
          name: newName.trim(),
          email: newEmail.trim(),
          role: "staff" as UserRole,
          createdAt: new Date().toISOString(),
        },
      ]);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
    } catch (err) {
      setAddError("Failed to create staff account. Check your internet connection.");
      console.error(err);
    } finally {
      setAddLoading(false);
    }
  }

  if (authLoading || !isAdmin) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Staff Management</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Add, remove, and manage staff accounts</p>
      </div>

      {/* Add Staff Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Add New Staff</h2>
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Ravi Kumar"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>
          {addError && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{addError}</p>
          )}
          <button
            type="submit"
            disabled={addLoading}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {addLoading ? (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            )}
            {addLoading ? "Creating..." : "Add Staff"}
          </button>
        </form>
      </div>

      {/* Staff List */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">All Users ({staffList.length})</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-400">Loading users...</div>
        ) : staffList.length === 0 ? (
          <div className="p-8 text-center text-gray-400">No users found</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {staffList.map((member) => (
              <div key={member.uid} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    member.role === "admin" ? "bg-indigo-100" : "bg-gray-100"
                  }`}>
                    <span className={`text-sm font-bold ${
                      member.role === "admin" ? "text-indigo-600" : "text-gray-500"
                    }`}>
                      {(member.name || member.email).charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">
                      {member.name || member.email}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      {member.name ? `${member.email} • ` : ""}
                      {member.uid === user?.uid ? "You" : member.role === "admin" ? "Admin" : "Staff"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {/* Role Toggle */}
                  {member.uid !== user?.uid && (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.uid, e.target.value as UserRole)}
                      disabled={updatingUid === member.uid}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
                    >
                      <option value="admin">Admin</option>
                      <option value="staff">Staff</option>
                    </select>
                  )}
                  {/* Delete */}
                  {member.uid !== user?.uid && (
                    <button
                      onClick={() => handleDelete(member.uid)}
                      disabled={updatingUid === member.uid}
                      className="inline-flex items-center px-2 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
                      title="Remove user"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
