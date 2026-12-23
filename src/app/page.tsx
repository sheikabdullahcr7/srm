"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getAllBillings } from "@/lib/billing-service";
import { BillingRecord, getTotal } from "@/types/billing";
import PageHeader from "@/components/PageHeader";

export default function Home() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [recentBills, setRecentBills] = useState<BillingRecord[]>([]);
  const [stats, setStats] = useState({
    totalBills: 0,
    totalExpense: 0,
    totalBalance: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.replace("/status");
    }
  }, [authLoading, isAdmin, router]);

  useEffect(() => {
    // Staff are bounced to /status, so only an admin should ever read the books —
    // otherwise every staff login fired a rejected query on the way out.
    if (authLoading || !isAdmin) return;

    async function fetchData() {
      try {
        const data = await getAllBillings();
        setRecentBills(data.slice(0, 5));
        setStats({
          totalBills: data.length,
          totalExpense: data.reduce((sum, r) => sum + getTotal(r) - Number(r.returnedAmount || 0), 0),
          totalBalance: data.reduce(
            (sum, r) => sum + (r.status === "returned" ? 0 : Number(r.balance || 0)),
            0
          ),
        });
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [authLoading, isAdmin]);

  const statCards = [
    {
      label: "Total bills",
      value: loading ? "—" : stats.totalBills.toLocaleString("en-IN"),
      hint: "All records on file",
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      ),
      iconClass: "bg-indigo-50 text-indigo-600",
      valueClass: "text-slate-900",
    },
    {
      label: "Total / expense",
      value: loading ? "—" : `₹${stats.totalExpense.toLocaleString("en-IN")}`,
      hint: "Net of refunds",
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      ),
      iconClass: "bg-emerald-50 text-emerald-600",
      valueClass: "text-slate-900",
    },
    {
      label: "Pending balance",
      value: loading ? "—" : `₹${stats.totalBalance.toLocaleString("en-IN")}`,
      hint: "Still to be collected",
      icon: (
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      ),
      iconClass: "bg-amber-50 text-amber-600",
      valueClass: "text-slate-900",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="A quick look at your billing activity today."
      >
        <Link
          href="/billing"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-indigo-700"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New bill
        </Link>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statCards.map((card) => (
          <div key={card.label} className="app-card p-5">
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconClass}`}>
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  {card.icon}
                </svg>
              </div>
              <span className="text-[13px] font-medium text-slate-500">{card.label}</span>
            </div>
            <p className={`mt-4 text-[28px] font-semibold leading-none tracking-tight ${card.valueClass}`}>
              {card.value}
            </p>
            <p className="mt-1.5 text-[12px] text-slate-400">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/billing"
          className="group relative overflow-hidden rounded-2xl bg-[#0f172a] p-5 text-white shadow-sm transition hover:bg-[#16203a]"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 transition group-hover:scale-105">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold">Create a new bill</h3>
              <p className="mt-0.5 text-[13px] text-slate-400">Automatic or manual bill number</p>
            </div>
          </div>
        </Link>
        <Link
          href="/accounts"
          className="app-card group p-5 transition hover:border-indigo-200 hover:shadow-md"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:scale-105">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Browse accounts</h3>
              <p className="mt-0.5 text-[13px] text-slate-500">Search, edit and print saved bills</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Recent Bills */}
      <div className="app-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">Recent bills</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">Latest five records</p>
          </div>
          <Link href="/accounts" className="text-[13px] font-semibold text-indigo-600 transition hover:text-indigo-700">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading bills…</div>
        ) : recentBills.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-500">No bills yet. Create your first bill to get started.</p>
            <Link
              href="/billing"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create bill
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentBills.map((bill) => {
              // totalAmount / balance / billingName can be absent on records
              // created before those fields existed, which is exactly why
              // getTotal() falls back to advance + balance.
              const total = getTotal(bill);
              const balance = Number(bill.balance || 0);
              return (
                <div key={bill.id} className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50/60">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[12px] font-bold text-indigo-600">
                      {(bill.billingName || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-slate-900">
                        {bill.billingName || "—"}
                      </p>
                      <p className="truncate text-[12.5px] text-slate-500">
                        {bill.customerName || "—"} · {bill.product || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13.5px] font-semibold text-slate-900">
                      ₹{total.toLocaleString("en-IN")}
                    </p>
                    <p className={`text-[11.5px] font-medium ${balance > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                      {balance > 0 ? `₹${balance.toLocaleString("en-IN")} pending` : "Fully paid"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
