"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Building2, Phone, Mail, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatLkr } from "@/lib/utils";

interface Customer {
  id: string;
  customerCode: string;
  companyName: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  paymentTerms: string | null;
  invoiceCount: number;
  outstandingBalance: string;
  addresses: Array<{
    id: string;
    type: "BILLING" | "DELIVERY";
    addressLine1: string;
    addressLine2: string | null;
    city: string | null;
  }>;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    companyName: "",
    contactPerson: "",
    phone: "",
    email: "",
    paymentTerms: "Due on receipt",
    billingAddressLine1: "",
    billingAddressLine2: "",
    billingCity: "",
    deliveryAddressLine1: "",
    deliveryCity: "",
  });

  async function loadCustomers(q = "") {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setCustomers(data.customers ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers(query);
  }, [query]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save customer");
      } else {
        setModalOpen(false);
        setForm({
          companyName: "",
          contactPerson: "",
          phone: "",
          email: "",
          paymentTerms: "Due on receipt",
          billingAddressLine1: "",
          billingAddressLine2: "",
          billingCity: "",
          deliveryAddressLine1: "",
          deliveryCity: "",
        });
        loadCustomers(query);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#19202B]">Customers</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Save customer billing and delivery details for fast invoicing
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Customer
          </button>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company, code, contact, or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
          />
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#19202B] text-white text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Billing Address</th>
                  <th className="px-4 py-3 text-right">Invoices</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Loading customers...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No customers found. Click &quot;Add Customer&quot; to create one.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => {
                    const billing = c.addresses.find((a) => a.type === "BILLING");
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {c.customerCode}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#19202B]">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#F45121]" />
                            {c.companyName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{c.contactPerson || "—"}</div>
                          <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5">
                            {c.phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3" /> {c.phone}
                              </span>
                            )}
                            {c.email && (
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3 h-3" /> {c.email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 text-xs">
                          {billing
                            ? [billing.addressLine1, billing.addressLine2, billing.city]
                                .filter(Boolean)
                                .join(", ")
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{c.invoiceCount}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#19202B]">
                          {formatLkr(c.outstandingBalance)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#19202B]">New Customer</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Company Name *
                  </label>
                  <input
                    required
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    placeholder="BOXY.LK PVT LTD"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Contact Person
                  </label>
                  <input
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Phone Number
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Payment Terms
                  </label>
                  <input
                    value={form.paymentTerms}
                    onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Billing Address Line 1 *
                  </label>
                  <input
                    required
                    value={form.billingAddressLine1}
                    onChange={(e) => setForm({ ...form, billingAddressLine1: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Billing Address Line 2
                  </label>
                  <input
                    value={form.billingAddressLine2}
                    onChange={(e) => setForm({ ...form, billingAddressLine2: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Billing City
                  </label>
                  <input
                    value={form.billingCity}
                    onChange={(e) => setForm({ ...form, billingCity: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-[#E2E8F0]">
                  <label className="block text-xs font-semibold text-[#19202B] mb-1">
                    Delivery Address (optional if different from billing)
                  </label>
                  <input
                    value={form.deliveryAddressLine1}
                    onChange={(e) => setForm({ ...form, deliveryAddressLine1: e.target.value })}
                    placeholder="Delivery street address"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#F45121] hover:bg-[#d94317] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
