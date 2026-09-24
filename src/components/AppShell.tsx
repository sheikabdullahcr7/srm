"use client";

import { useAuth } from "@/lib/auth-context";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Navigation from "./Navigation";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, isAdmin } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (!loading && !user && !isLoginPage) {
      router.push("/login");
    }
  }, [user, loading, isLoginPage, router]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-500">
          <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="font-medium">Loading...</span>
        </div>
      </div>
    );
  }

  // Login page — no nav, no auth check
  if (isLoginPage || !user) {
    return <>{children}</>;
  }

  // Authenticated — show nav + content
  return (
    <div className="flex min-h-screen">
      <Navigation onLogout={logout} isAdmin={isAdmin} />
      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8 overflow-auto">{children}</main>
    </div>
  );
}
