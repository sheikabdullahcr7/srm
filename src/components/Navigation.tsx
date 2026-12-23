"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function getNavItems(isAdmin: boolean) {
  const items = [
    {
      href: "/",
      label: "Dashboard",
      adminOnly: true,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      href: "/billing",
      label: "New Bill",
      adminOnly: false,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4v16m8-8H4" />
        </svg>
      ),
    },
    {
      href: "/status",
      label: "Status",
      adminOnly: false,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
      ),
    },
    {
      href: "/accounts",
      label: "Accounts",
      adminOnly: false,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      href: "/orders",
      label: "Orders",
      adminOnly: false,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
    },
    {
      href: "/admin",
      label: "Staff",
      adminOnly: true,
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
  ];
  return items.filter((item) => !item.adminOnly || isAdmin);
}

/**
 * Short labels for the bottom bar. An admin sees seven entries there, and
 * "Dashboard"/"Sign Out" are wide enough at 10px that seven of them overflow a
 * 320px phone and squash the row.
 */
const MOBILE_LABELS: Record<string, string> = {
  "/": "Home",
  "/billing": "Bill",
  "/status": "Status",
  "/accounts": "Accounts",
  "/orders": "Orders",
  "/admin": "Staff",
};

/** Sub-routes keep their section highlighted (e.g. /orders/new → Orders). */
function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(value: string): string {
  const cleaned = value.trim();
  if (!cleaned) return "U";
  const parts = cleaned.split(/[\s@._-]+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "U";
}

export default function Navigation({
  onLogout,
  isAdmin = false,
  userEmail = "",
}: {
  onLogout?: () => void;
  isAdmin?: boolean;
  userEmail?: string;
}) {
  const pathname = usePathname();
  const navItems = getNavItems(isAdmin);
  const current = navItems.find((item) => isActivePath(pathname, item.href));

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-slate-800/60 bg-[#0f172a] md:flex">
        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="SRM Electronics" className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight text-white">SRM BillBook</p>
            <p className="truncate text-[11px] text-slate-400">Service centre billing</p>
          </div>
        </div>

        <p className="px-6 pb-2 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Workspace
        </p>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map((item) => {
            const isActive = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition ${
                  isActive
                    ? "bg-indigo-500/15 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-400" />
                )}
                <span className={isActive ? "text-indigo-300" : "text-slate-500 group-hover:text-slate-300"}>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-slate-800/60 p-3">
          {userEmail && (
            <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[11px] font-bold text-indigo-200">
                {initials(userEmail)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-slate-200">{userEmail}</p>
                <p className="text-[10.5px] uppercase tracking-wider text-slate-500">
                  {isAdmin ? "Administrator" : "Staff"}
                </p>
              </div>
            </div>
          )}
          {onLogout && (
            <button
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-400 transition hover:bg-red-500/10 hover:text-red-300"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign out
            </button>
          )}
        </div>
      </aside>

      {/* ── Mobile top bar ── */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="SRM Electronics" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="text-[13px] font-semibold leading-tight text-slate-900">{current?.label ?? "BillBook"}</p>
            <p className="text-[10px] leading-tight text-slate-400">SRM BillBook</p>
          </div>
        </div>
        {onLogout && (
          <button
            onClick={onLogout}
            className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            Sign out
          </button>
        )}
      </header>

      {/* ── Mobile bottom nav ── */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200/80 bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex h-16 items-stretch justify-around px-1">
          {navItems.map((item) => {
            const isActive = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? "text-indigo-600" : "text-slate-400 active:text-slate-600"
                }`}
              >
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                    isActive ? "bg-indigo-50" : ""
                  }`}
                >
                  {item.icon}
                </span>
                <span className="max-w-full truncate text-[10px] font-semibold leading-none">
                  {MOBILE_LABELS[item.href] ?? item.label}
                </span>
              </Link>
            );
          })}
          {onLogout && (
            <button
              onClick={onLogout}
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-slate-400 transition-colors active:text-red-500"
            >
              <span className="flex h-7 w-10 items-center justify-center">
                <svg className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </span>
              <span className="max-w-full truncate text-[10px] font-semibold leading-none">Exit</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
