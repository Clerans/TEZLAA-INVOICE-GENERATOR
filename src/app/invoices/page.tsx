"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FilePlus2, Search, Download, Copy, Eye } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatLkr } from "@/lib/utils";

interface InvoiceRow {
  id: string;
  invoiceNumber: string | null;
  draftCode: string;
  customerNameSnapshot: string;
  status: string;
  issueDate: string;
  grandTotal: string;
}

const STATUSES = ["ALL", "DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED"];

function InvoiceHistoryInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "ALL";

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setStatus(searchParams.get("status") || "ALL");
  }, [searchParams]);

  async function loadInvoices() {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/invoices?q=${encodeURIComponent(query)}&status=${encodeURIComponent(status)}`
      );
      const data = await res.json();
      setInvoices(data.invoices ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, status]);

  async function handleDuplicate(id: string) {
    const res = await fetch(`/api/invoices/${id}`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      router.push(`/invoices/${data.invoice.id}/edit`);
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#19202B]">Invoice History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search, filter, view, duplicate, and download A4 PDF invoices
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm"
        >
          <FilePlus2 className="w-4 h-4" />
          Create Invoice
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoice number or customer..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#19202B] text-white text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Invoice No</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-[#19202B]">
                      {inv.invoiceNumber || inv.draftCode}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{inv.customerNameSnapshot}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {new Date(inv.issueDate).toISOString().slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#19202B]">
                      {formatLkr(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/invoices/${inv.id}/edit`}
                          className="p-1.5 rounded border border-[#E2E8F0] hover:bg-slate-50"
                          title="View / Edit"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <a
                          href={`/api/invoices/${inv.id}/pdf`}
                          className="p-1.5 rounded border border-[#E2E8F0] hover:bg-slate-50 text-[#F45121]"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(inv.id)}
                          className="p-1.5 rounded border border-[#E2E8F0] hover:bg-slate-50 cursor-pointer"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function InvoicesHistoryPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading...</div>}>
        <InvoiceHistoryInner />
      </Suspense>
    </AppShell>
  );
}
