"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Save,
  CheckCircle2,
  Download,
  Printer,
} from "lucide-react";
import { calculateInvoiceTotals, type DiscountTypeValue } from "@/lib/calculations";
import { formatLkr } from "@/lib/utils";

interface CustomerOption {
  id: string;
  customerCode: string;
  companyName: string;
  addresses: Array<{
    type: "BILLING" | "DELIVERY";
    addressLine1: string;
    addressLine2: string | null;
    city: string | null;
  }>;
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  unitPrice: string;
}

interface CompanyInfo {
  name: string;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  signatureUrl?: string | null;
  bankAccounts?: Array<{
    bankName: string;
    branchName?: string | null;
    accountName: string;
    accountNumber: string;
  }>;
}

export interface InvoiceEditorInitial {
  id?: string;
  invoiceNumber?: string | null;
  draftCode?: string;
  status?: string;
  customerId?: string;
  issueDate?: string;
  dueDate?: string;
  billingAddress?: string;
  deliveryAddress?: string;
  discountType?: DiscountTypeValue;
  discountValue?: string;
  taxRate?: string;
  deliveryCharge?: string;
  notes?: string;
  showSignature?: boolean;
  items?: Array<{
    productId?: string | null;
    description: string;
    quantity: number;
    unitPrice: string;
  }>;
}

function formatAddress(addr?: {
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
}): string {
  if (!addr) return "";
  return [addr.addressLine1, addr.addressLine2, addr.city].filter(Boolean).join(", ");
}

export function InvoiceEditor({ initial }: { initial?: InvoiceEditorInitial }) {
  const router = useRouter();
  const isReadOnly = Boolean(initial?.status && initial.status !== "DRAFT");

  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [company, setCompany] = useState<CompanyInfo | null>(null);

  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [issueDate, setIssueDate] = useState(
    initial?.issueDate ?? new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [billingAddress, setBillingAddress] = useState(initial?.billingAddress ?? "");
  const [deliveryAddress, setDeliveryAddress] = useState(initial?.deliveryAddress ?? "");
  const [sameAsBilling, setSameAsBilling] = useState(
    initial?.billingAddress ? initial.billingAddress === initial.deliveryAddress : true
  );
  const [discountType, setDiscountType] = useState<DiscountTypeValue>(
    initial?.discountType ?? "NONE"
  );
  const [discountValue, setDiscountValue] = useState(initial?.discountValue ?? "0");
  const [taxRate, setTaxRate] = useState(initial?.taxRate ?? "0");
  const [deliveryCharge, setDeliveryCharge] = useState(initial?.deliveryCharge ?? "0");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [showSignature, setShowSignature] = useState(initial?.showSignature ?? true);

  const [items, setItems] = useState<
    Array<{ productId?: string | null; description: string; quantity: number; unitPrice: string }>
  >(
    initial?.items?.length
      ? initial.items
      : [{ productId: null, description: "", quantity: 1, unitPrice: "0.00" }]
  );

  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/customers").then((r) => r.json()),
      fetch("/api/products").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([custData, prodData, setData]) => {
      setCustomers(custData.customers ?? []);
      setProducts(prodData.products ?? []);
      setCompany(setData.company ?? null);
    });
  }, []);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );

  function handleCustomerChange(nextId: string) {
    setCustomerId(nextId);
    const cust = customers.find((c) => c.id === nextId);
    if (!cust) return;
    const billing = formatAddress(cust.addresses.find((a) => a.type === "BILLING"));
    const delivery = formatAddress(cust.addresses.find((a) => a.type === "DELIVERY"));
    setBillingAddress(billing);
    if (sameAsBilling || !delivery) {
      setDeliveryAddress(billing);
    } else {
      setDeliveryAddress(delivery);
    }
  }

  function handleProductSelect(idx: number, prodId: string) {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, productId: prod.id, description: prod.name, unitPrice: prod.unitPrice }
          : row
      )
    );
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { productId: null, description: "", quantity: 1, unitPrice: "0.00" },
    ]);
  }

  function removeItem(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function duplicateItem(idx: number) {
    setItems((prev) => {
      const copy = [...prev];
      copy.splice(idx + 1, 0, { ...prev[idx] });
      return copy;
    });
  }

  function moveItem(idx: number, dir: -1 | 1) {
    setItems((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  }

  const totals = useMemo(() => {
    try {
      return calculateInvoiceTotals({
        items,
        discountType,
        discountValue,
        taxRate,
        deliveryCharge,
      });
    } catch {
      return null;
    }
  }, [items, discountType, discountValue, taxRate, deliveryCharge]);

  async function handleSave(action: "DRAFT" | "FINALIZE") {
    setError(null);
    setSavedNotice(null);
    setSaving(true);
    try {
      const payload = {
        customerId,
        issueDate,
        dueDate: dueDate || null,
        billingAddress,
        deliveryAddress: sameAsBilling ? billingAddress : deliveryAddress,
        discountType,
        discountValue: Number(discountValue) || 0,
        taxRate: Number(taxRate) || 0,
        deliveryCharge: Number(deliveryCharge) || 0,
        notes,
        showSignature,
        action,
        items: items.map((it) => ({
          productId: it.productId || null,
          description: it.description,
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
        })),
      };

      const url = initial?.id ? `/api/invoices/${initial.id}` : "/api/invoices";
      const method = initial?.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save invoice");
      } else {
        setSavedNotice(
          action === "FINALIZE"
            ? `Invoice finalized as ${data.invoice.invoiceNumber}`
            : "Draft saved"
        );
        if (!initial?.id || action === "FINALIZE") {
          router.push(`/invoices/${data.invoice.id}/edit`);
          router.refresh();
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicateInvoice() {
    if (!initial?.id) return;
    const res = await fetch(`/api/invoices/${initial.id}`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      router.push(`/invoices/${data.invoice.id}/edit`);
    }
  }

  async function handleDownloadPdf() {
    if (!initial?.id) return;
    setError(null);
    setDownloadingPdf(true);
    try {
      const res = await fetch(`/api/invoices/${initial.id}/pdf`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || `Failed to download PDF (${res.status})`);
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] || `${initial.invoiceNumber || initial.draftCode || "invoice"}.pdf`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Network error while downloading PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  }

  const displayInvNum = initial?.invoiceNumber || initial?.draftCode || "DRAFT (Auto on Finalize)";
  const bank = company?.bankAccounts?.[0];

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-[#E2E8F0] px-5 py-3.5">
        <div>
          <h1 className="text-lg font-bold text-[#19202B]">{displayInvNum}</h1>
          <p className="text-xs text-slate-500">
            {isReadOnly
              ? `Status: ${initial?.status} (Read-only finalized invoice)`
              : "Live A4 split-screen editor — changes update the preview instantly"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initial?.id && (
            <>
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#19202B] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-[#F45121]" />
                {downloadingPdf ? "Generating PDF..." : "Download PDF"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#19202B] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDuplicateInvoice}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#19202B] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                Duplicate
              </button>
            </>
          )}

          {!isReadOnly && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("DRAFT")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#19202B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave("FINALIZE")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F45121] hover:bg-[#d94317] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Finalize Invoice
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {savedNotice}
        </div>
      )}

      {/* Split Screen: 55% Left Editor / 45% Right Live A4 Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Panel (55% -> 7 cols on 12-col grid) */}
        <div className="no-print xl:col-span-7 space-y-5">
          {/* Customer & Dates */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#19202B] uppercase tracking-wider">
              Invoice & Customer Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold mb-1">Customer *</label>
                <select
                  disabled={isReadOnly}
                  value={customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm bg-white"
                >
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Invoice Date *</label>
                <input
                  disabled={isReadOnly}
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Due Date (Optional)</label>
                <input
                  disabled={isReadOnly}
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Billing Address *</label>
                <textarea
                  disabled={isReadOnly}
                  rows={2}
                  value={billingAddress}
                  onChange={(e) => {
                    setBillingAddress(e.target.value);
                    if (sameAsBilling) setDeliveryAddress(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold">Delivery Destination *</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      disabled={isReadOnly}
                      type="checkbox"
                      checked={sameAsBilling}
                      onChange={(e) => {
                        setSameAsBilling(e.target.checked);
                        if (e.target.checked) setDeliveryAddress(billingAddress);
                      }}
                    />
                    Same as billing
                  </label>
                </div>
                <textarea
                  disabled={isReadOnly || sameAsBilling}
                  rows={2}
                  value={sameAsBilling ? billingAddress : deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#19202B] uppercase tracking-wider">
                Products & Line Items
              </h2>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF3ED] text-[#F45121] text-xs font-semibold hover:bg-[#F45121] hover:text-white transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Item
                </button>
              )}
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const lineCalc = totals?.items[idx];
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F7F8FA]/60 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-5">
                        <select
                          disabled={isReadOnly}
                          value={item.productId ?? ""}
                          onChange={(e) => handleProductSelect(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs bg-white mb-1"
                        >
                          <option value="">-- Select from catalog (or type below) --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name} (Rs. {p.unitPrice})
                            </option>
                          ))}
                        </select>
                        <input
                          disabled={isReadOnly}
                          placeholder="Product description *"
                          value={item.description}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, description: e.target.value } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-sm bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] text-slate-500 mb-0.5">Qty</label>
                        <input
                          disabled={isReadOnly}
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, quantity: Number(e.target.value) || 0 } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-sm text-right bg-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] text-slate-500 mb-0.5">Unit Price</label>
                        <input
                          disabled={isReadOnly}
                          type="number"
                          step="0.01"
                          min={0}
                          value={item.unitPrice}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, unitPrice: e.target.value } : r
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-sm text-right bg-white"
                        />
                      </div>

                      <div className="sm:col-span-3 text-right">
                        <div className="text-[10px] text-slate-500">Amount</div>
                        <div className="text-sm font-bold text-[#19202B]">
                          {formatLkr(lineCalc?.lineTotal ?? 0)}
                        </div>
                        {!isReadOnly && (
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <button
                              type="button"
                              onClick={() => moveItem(idx, -1)}
                              className="p-1 text-slate-400 hover:text-[#19202B]"
                              title="Move up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, 1)}
                              className="p-1 text-slate-400 hover:text-[#19202B]"
                              title="Move down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateItem(idx)}
                              className="p-1 text-slate-400 hover:text-[#19202B]"
                              title="Duplicate item"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeItem(idx)}
                              className="p-1 text-slate-400 hover:text-red-600"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Discounts, Tax, Delivery & Notes */}
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#19202B] uppercase tracking-wider">
              Adjustments & Notes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Discount Type</label>
                <select
                  disabled={isReadOnly}
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountTypeValue)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm bg-white"
                >
                  <option value="NONE">None</option>
                  <option value="FIXED">Fixed (LKR)</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Discount Value</label>
                <input
                  disabled={isReadOnly || discountType === "NONE"}
                  type="number"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tax (%)</label>
                <input
                  disabled={isReadOnly}
                  type="number"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery (LKR)</label>
                <input
                  disabled={isReadOnly}
                  type="number"
                  step="0.01"
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Notes</label>
                <textarea
                  disabled={isReadOnly}
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional payment instructions or delivery notes..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm pt-6 cursor-pointer">
                <input
                  disabled={isReadOnly}
                  type="checkbox"
                  checked={showSignature}
                  onChange={(e) => setShowSignature(e.target.checked)}
                />
                Include Signature Line
              </label>
            </div>
          </div>
        </div>

        {/* Right Panel (45% -> 5 cols): Live A4 Preview */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6 text-[#19202B] text-xs">
          <div className="flex justify-between items-start pb-4 border-b-2 border-[#F45121]">
            <div>
              <img
                src={company?.logoUrl || "/brand/tezlaa-logo.png"}
                alt="TEZLAA"
                className="h-12 w-12 object-contain mb-2"
              />
              <div className="font-bold text-sm">
                {company?.name || "TEZLAA GLOBAL VENTURES (PVT) LTD"}
              </div>
              <div className="text-[11px] text-slate-500">
                {[company?.addressLine1, company?.city].filter(Boolean).join(", ")}
              </div>
              <div className="text-[11px] text-slate-500">
                {[company?.phone, company?.email].filter(Boolean).join(" | ")}
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-extrabold text-[#F45121] tracking-wider">INVOICE</div>
              <div className="mt-1">
                <span className="font-semibold">No:</span> {displayInvNum}
              </div>
              <div>
                <span className="font-semibold">Date:</span> {issueDate}
              </div>
              {dueDate && (
                <div>
                  <span className="font-semibold">Due:</span> {dueDate}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 my-4">
            <div className="p-2.5 rounded border border-[#E2E8F0]">
              <div className="text-[10px] font-bold text-[#F45121] uppercase mb-1">Bill To</div>
              <div className="font-bold">{selectedCustomer?.companyName || "Select Customer"}</div>
              <div className="text-[11px] text-slate-600 whitespace-pre-line">
                {billingAddress || "—"}
              </div>
            </div>
            <div className="p-2.5 rounded border border-[#E2E8F0]">
              <div className="text-[10px] font-bold text-[#F45121] uppercase mb-1">
                Delivery Destination
              </div>
              <div className="font-bold">{selectedCustomer?.companyName || "Select Customer"}</div>
              <div className="text-[11px] text-slate-600 whitespace-pre-line">
                {(sameAsBilling ? billingAddress : deliveryAddress) || "—"}
              </div>
            </div>
          </div>

          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-[#19202B] text-white">
                <th className="py-1.5 px-2 text-left">#</th>
                <th className="py-1.5 px-2 text-left">Description</th>
                <th className="py-1.5 px-2 text-right">Qty</th>
                <th className="py-1.5 px-2 text-right">Price</th>
                <th className="py-1.5 px-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-1.5 px-2">{idx + 1}</td>
                  <td className="py-1.5 px-2">{it.description || "—"}</td>
                  <td className="py-1.5 px-2 text-right">{it.quantity}</td>
                  <td className="py-1.5 px-2 text-right">{formatLkr(it.unitPrice)}</td>
                  <td className="py-1.5 px-2 text-right font-semibold">
                    {formatLkr(totals?.items[idx]?.lineTotal ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-12 gap-3 mt-4">
            <div className="col-span-7 p-3 rounded bg-[#FFF3ED] border border-orange-200">
              <div className="text-[10px] font-bold text-[#F45121] uppercase mb-1">
                Payment Details
              </div>
              {bank ? (
                <div className="space-y-0.5 text-[11px]">
                  <div>
                    <span className="font-semibold">Bank:</span> {bank.bankName}
                  </div>
                  <div>
                    <span className="font-semibold">Account:</span> {bank.accountName}
                  </div>
                  <div>
                    <span className="font-semibold">A/C No:</span> {bank.accountNumber}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">Update bank details in Settings</div>
              )}
            </div>

            <div className="col-span-5 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Total Qty</span>
                <span>{totals?.totalQuantity ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatLkr(totals?.subtotal ?? 0)}</span>
              </div>
              {Number(totals?.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatLkr(totals?.discountAmount ?? 0)}</span>
                </div>
              )}
              {Number(totals?.taxAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Tax ({taxRate}%)</span>
                  <span>{formatLkr(totals?.taxAmount ?? 0)}</span>
                </div>
              )}
              {Number(totals?.deliveryCharge ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{formatLkr(totals?.deliveryCharge ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between items-center bg-[#F45121] text-white font-bold px-2.5 py-1.5 rounded mt-1">
                <span>GRAND TOTAL</span>
                <span>{formatLkr(totals?.grandTotal ?? 0)}</span>
              </div>
            </div>
          </div>

          {notes && (
            <div className="mt-3 pt-2 border-t border-[#E2E8F0] text-[11px] text-slate-600">
              <span className="font-semibold">Notes:</span> {notes}
            </div>
          )}

          {showSignature && (
            <div className="mt-6 flex justify-end">
              <div className="w-36 border-t border-[#19202B] pt-1 text-center text-[10px] text-slate-600">
                Authorized Signature
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
