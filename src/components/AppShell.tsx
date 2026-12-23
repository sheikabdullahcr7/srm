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
    if (loading) return;
    if (!user && !isLoginPage) {
      // replace, not push: the protected URL should not stay in the back stack
      router.replace("/login");
    } else if (user && isLoginPage) {
      router.replace("/");
    }
  }, [user, loading, isLoginPage, router]);

  // The sign-in screen never waits on the auth check, so it never flashes a
  // spinner when it is the destination anyway.
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Signed out (or still checking) — show the splash instead of the page.
  // Rendering `children` here would mount protected screens before the redirect
  // lands: they would fire Firestore reads that the rules reject, flash an empty
  // table, and log errors for a user who is about to be sent to /login anyway.
  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6fa]" aria-busy="true">
        <div className="flex items-center gap-3 text-slate-500">
          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-sm font-medium">{loading ? "Loading workspace…" : "Redirecting to sign in…"}</span>
        </div>
      </div>
    );
  }

  // Authenticated — show nav + content
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Navigation onLogout={logout} isAdmin={isAdmin} userEmail={user.email ?? ""} />
      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8 lg:px-10">
        <div className="mx-auto w-full max-w-[1240px]">{children}</div>
      </main>
    </div>
  );
}
