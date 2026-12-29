"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  FilePlus2,
  TrendingUp,
  Wallet,
  Clock,
  AlertTriangle,
  Users,
  ArrowRight,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatLkr } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalInvoiced: string;
    totalReceived: string;
    outstanding: string;
    overdueCount: number;
    customerCount: number;
  };
  monthlySales: Array<{ month: string; total: number }>;
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string | null;
    draftCode: string;
    customerNameSnapshot: string;
    status: string;
    issueDate: string;
    grandTotal: string;
  }>;
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  ISSUED: "bg-amber-100 text-amber-800",
  PARTIALLY_PAID: "bg-blue-100 text-blue-800",
  PAID: "bg-emerald-100 text-emerald-800",
  OVERDUE: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-500",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#19202B]">Dashboard</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Overview of TEZLAA GLOBAL VENTURES (PVT) LTD invoicing activity
            </p>
          </div>
          <Link
            href="/invoices/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm shadow-sm transition"
          >
            <FilePlus2 className="w-4 h-4" />
            Quick Create Invoice
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Invoiced</span>
              <TrendingUp className="w-4 h-4 text-[#F45121]" />
            </div>
            <div className="mt-2 text-xl font-bold text-[#19202B]">
              {loading ? "—" : formatLkr(data?.kpis.totalInvoiced ?? 0)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Received</span>
              <Wallet className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-xl font-bold text-[#19202B]">
              {loading ? "—" : formatLkr(data?.kpis.totalReceived ?? 0)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Outstanding</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-xl font-bold text-[#19202B]">
              {loading ? "—" : formatLkr(data?.kpis.outstanding ?? 0)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Overdue Invoices</span>
              <AlertTriangle className="w-4 h-4 text-red-600" />
            </div>
            <div className="mt-2 text-xl font-bold text-[#19202B]">
              {loading ? "—" : (data?.kpis.overdueCount ?? 0)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Customers</span>
              <Users className="w-4 h-4 text-[#19202B]" />
            </div>
            <div className="mt-2 text-xl font-bold text-[#19202B]">
              {loading ? "—" : (data?.kpis.customerCount ?? 0)}
            </div>
          </div>
        </div>

        {/* Chart & Recent Invoices */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-6">
            <h2 className="text-base font-semibold text-[#19202B] mb-4">Monthly Sales (LKR)</h2>
            <div className="h-72">
              {data?.monthlySales?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 12, fill: "#64748B" }} />
                    <Tooltip
                      formatter={(val: number) => formatLkr(val)}
                      contentStyle={{ borderRadius: 8, borderColor: "#E2E8F0" }}
                    />
                    <Bar dataKey="total" fill="#F45121" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No issued invoices yet. Create your first invoice to see monthly sales.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#19202B]">Recent Invoices</h2>
              <Link
                href="/invoices"
                className="text-xs font-medium text-[#F45121] hover:underline inline-flex items-center gap-1"
              >
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex-1 divide-y divide-[#E2E8F0]">
              {data?.recentInvoices?.length ? (
                data.recentInvoices.map((inv) => (
                  <Link
                    key={inv.id}
                    href={`/invoices/${inv.id}/edit`}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60 px-1 rounded transition"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#19202B] truncate">
                        {inv.invoiceNumber || inv.draftCode}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {inv.customerNameSnapshot}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-[#19202B]">
                        {formatLkr(inv.grandTotal)}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          STATUS_BADGE[inv.status] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="py-12 text-center text-sm text-slate-400">
                  No invoices created yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
