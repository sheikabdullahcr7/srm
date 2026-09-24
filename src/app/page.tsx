"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getAllBillings } from "@/lib/billing-service";
import { BillingRecord, getTotal } from "@/types/billing";

export default function Home() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [recentBills, setRecentBills] = useState<BillingRecord[]>([]);
  const [stats, setStats] = useState({
    totalBills: 0,
    totalRevenue: 0,
    totalBalance: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.replace("/status");
    }
  }, [authLoading, isAdmin, router]);

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await getAllBillings();
        setRecentBills(data.slice(0, 5));
        setStats({
          totalBills: data.length,
          totalRevenue: data.reduce((sum, r) => sum + getTotal(r) - Number(r.returnedAmount || 0), 0),
          totalBalance: data.reduce((sum, r) => sum + (r.status === "returned" ? 0 : r.balance), 0),
        });
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Overview of your billing activity</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Total Bills</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{loading ? "—" : stats.totalBills}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Total Revenue</span>
          </div>
          <p className="text-3xl font-bold text-green-600">
            {loading ? "—" : `₹${stats.totalRevenue.toLocaleString("en-IN")}`}
          </p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="text-sm font-medium text-gray-500">Pending Balance</span>
          </div>
          <p className="text-3xl font-bold text-amber-600">
            {loading ? "—" : `₹${stats.totalBalance.toLocaleString("en-IN")}`}
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/billing"
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl p-6 shadow-lg shadow-indigo-200 transition-all duration-200 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold">Create New Bill</h3>
              <p className="text-indigo-200 text-sm">Add a new billing record</p>
            </div>
          </div>
        </Link>
        <Link
          href="/accounts"
          className="bg-white hover:bg-gray-50 text-gray-900 rounded-2xl p-6 shadow-sm border border-gray-100 transition-all duration-200 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold">View Accounts</h3>
              <p className="text-gray-500 text-sm">See all billed details</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Recent Bills */}        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">Recent Bills</h2>
          <Link href="/accounts" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            View All →
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-400">Loading...</div>
        ) : recentBills.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400 mb-4">No bills yet. Create your first bill!</p>
            <Link
              href="/billing"
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Bill
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {recentBills.map((bill) => (
              <div key={bill.id} className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 hover:bg-gray-50/50">
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 bg-indigo-100 rounded-xl flex items-center justify-center shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-indigo-600">
                      {bill.billingName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{bill.billingName}</p>
                    <p className="text-xs sm:text-sm text-gray-500 truncate">{bill.customerName} • {bill.product}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-gray-900">₹{bill.totalAmount.toLocaleString("en-IN")}</p>
                  <p className={`text-xs font-medium ${bill.balance > 0 ? "text-amber-600" : "text-green-600"}`}>
                    {bill.balance > 0 ? `₹${bill.balance.toLocaleString("en-IN")} pending` : "Fully paid"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
