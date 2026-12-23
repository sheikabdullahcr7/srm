"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, UserRole } from "@/lib/auth-context";
import PageHeader from "@/components/PageHeader";
import { app, db } from "@/lib/firebase";
import {
  collection,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";

interface StaffUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

/**
 * Admins first, then by name. The previous comparator returned -1 for any
 * admin on the left without ever declaring the reverse case, so the order it
 * produced was not a valid sort and could drop entries about unpredictably.
 */
function byRoleThenName(a: StaffUser, b: StaffUser): number {
  if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
  return (a.name || a.email).localeCompare(b.name || b.email);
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
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.replace("/status");
    }
  }, [authLoading, isAdmin, router]);

  /*
   * Load the user list. Every state update happens after the first `await`, which
   * keeps the render passive: the old version called a loader that flipped
   * `loading` synchronously from the effect body, forcing a second render on
   * every mount.
   */
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;

    (async () => {
      try {
        const snap = await getDocs(collection(db, "users"));
        if (cancelled) return;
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
        users.sort(byRoleThenName);
        setStaffList(users);
        setLoadError("");
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching users:", err);
        // Silently falling through to “No users found” hid real failures.
        setLoadError("Could not load the user list. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloadKey]);

  async function handleRoleChange(uid: string, newRole: UserRole) {
    setUpdatingUid(uid);
    try {
      await updateDoc(doc(db, "users", uid), { role: newRole });
      setStaffList((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, role: newRole } : u)).sort(byRoleThenName)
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

    // Reuse the key the SDK was configured with instead of a second hardcoded copy
    const apiKey = app.options.apiKey;
    if (!apiKey) {
      setAddError("Firebase is not configured correctly (missing API key).");
      return;
    }

    setAddLoading(true);
    try {
      // Firebase Auth REST API — the client SDK cannot create accounts without
      // signing the new user in, which would kick the admin out of the app.
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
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

      setStaffList((prev) =>
        [
          ...prev,
          {
            uid: data.localId,
            name: newName.trim(),
            email: newEmail.trim(),
            role: "staff" as UserRole,
            createdAt: new Date().toISOString(),
          },
        ].sort(byRoleThenName)
      );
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
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <PageHeader
        eyebrow="Team"
        title="Staff management"
        description="Add, remove, and manage the accounts that can sign in to BillBook."
      />

      {/* Add Staff Form */}
      <div className="app-card p-5 sm:p-6">
        <h2 className="mb-4 text-[15px] font-semibold text-slate-900">Add new staff</h2>
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Ravi Kumar"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="staff@example.com"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 6 characters"
                className="input-field"
              />
            </div>
          </div>
          {addError && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">{addError}</p>
          )}
          <button
            type="submit"
            disabled={addLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-[13px] font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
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
      <div className="app-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-slate-900">All users</h2>
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11.5px] font-semibold text-slate-500">
            {staffList.length}
          </span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-[13px] text-slate-400">Loading users…</div>
        ) : loadError ? (
          <div className="p-6 text-center">
            <p className="text-sm font-medium text-red-700">{loadError}</p>
            <button
              onClick={() => {
                setLoading(true);
                setReloadKey((key) => key + 1);
              }}
              className="mt-3 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Retry
            </button>
          </div>
        ) : staffList.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-slate-400">No users found</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {staffList.map((member) => (
              <div key={member.uid} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                    member.role === "admin" ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-500"
                  }`}>
                    <span className={`text-sm font-bold ${
                      member.role === "admin" ? "text-indigo-600" : "text-gray-500"
                    }`}>
                      {(member.name || member.email).charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-900">
                      {member.name || member.email}
                    </p>
                    <p className="truncate text-[11.5px] text-slate-400">
                      {member.name ? `${member.email} • ` : ""}
                      {member.uid === user?.uid ? "You" : member.role === "admin" ? "Admin" : "Staff"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  {/* Role Toggle */}
                  {member.uid !== user?.uid && (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member.uid, e.target.value as UserRole)}
                      disabled={updatingUid === member.uid}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50"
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
