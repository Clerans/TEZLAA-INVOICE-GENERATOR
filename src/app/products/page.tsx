"use client";

import { useEffect, useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { Plus, Search, Upload, Check, Pencil, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatLkr } from "@/lib/utils";

interface Product {
  id: string;
  sku: string;
  name: string;
  unitPrice: string;
  unit: string;
  category: { id: string; name: string } | null;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const [newProduct, setNewProduct] = useState({
    sku: "",
    name: "",
    unitPrice: "",
    categoryName: "",
    unit: "pcs",
  });

  async function loadProducts(q = "") {
    setLoading(true);
    try {
      const res = await fetch(`/api/products?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setProducts(data.products ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts(query);
  }, [query]);

  async function handleSavePrice(id: string) {
    await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unitPrice: Number(editPrice) }),
    });
    setEditingId(null);
    loadProducts(query);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newProduct),
    });
    if (res.ok) {
      setModalOpen(false);
      setNewProduct({ sku: "", name: "", unitPrice: "", categoryName: "", unit: "pcs" });
      loadProducts(query);
    }
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg(null);

    let rawRows: Array<Record<string, unknown>> = [];
    if (file.name.endsWith(".csv")) {
      const text = await file.text();
      const parsed = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true });
      rawRows = parsed.data;
    } else {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
    }

    const mapped = rawRows
      .map((r) => ({
        sku: String(r.sku ?? r.SKU ?? r.code ?? r.Code ?? "").trim(),
        name: String(r.name ?? r.Name ?? r.product ?? r.Product ?? "").trim(),
        unitPrice: Number(r.unitPrice ?? r.price ?? r.Price ?? r["Unit Price"] ?? 0),
        category: String(r.category ?? r.Category ?? "").trim() || undefined,
      }))
      .filter((r) => r.sku && r.name && Number.isFinite(r.unitPrice));

    const res = await fetch("/api/products/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: mapped }),
    });
    const data = await res.json();
    if (res.ok) {
      setImportMsg(`Imported ${data.imported} products successfully.`);
      loadProducts(query);
    } else {
      setImportMsg(data.error || "Import failed.");
    }
    e.target.value = "";
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#19202B]">Products</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage TEZLAA product catalog. Updating a price preserves previously issued invoices.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-[#19202B] font-semibold text-sm cursor-pointer">
              <Upload className="w-4 h-4" />
              Import CSV/Excel
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileImport}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>
        </div>

        {importMsg && (
          <div className="rounded-xl bg-[#FFF3ED] border border-[#F45121]/30 px-4 py-3 text-sm text-[#19202B]">
            {importMsg}
          </div>
        )}

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
          />
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#19202B] text-white text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Unit Price (LKR)</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      Loading products...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No products found.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.sku}</td>
                      <td className="px-4 py-3 font-medium text-[#19202B]">{p.name}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">
                        {p.category?.name || "Uncategorized"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#19202B]">
                        {editingId === p.id ? (
                          <input
                            type="number"
                            step="0.01"
                            value={editPrice}
                            onChange={(e) => setEditPrice(e.target.value)}
                            className="w-28 px-2 py-1 rounded border border-[#F45121] text-right text-sm"
                          />
                        ) : (
                          formatLkr(p.unitPrice)
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {editingId === p.id ? (
                          <button
                            type="button"
                            onClick={() => handleSavePrice(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(p.id);
                              setEditPrice(p.unitPrice);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E2E8F0] hover:bg-slate-50 text-xs font-medium cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit Price
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#19202B]">New Product</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Product Code (SKU) *</label>
                <input
                  required
                  value={newProduct.sku}
                  onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                  placeholder="TEZ-012"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Product Name *</label>
                <input
                  required
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit Price (LKR) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={newProduct.unitPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, unitPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <input
                    value={newProduct.categoryName}
                    onChange={(e) => setNewProduct({ ...newProduct, categoryName: e.target.value })}
                    placeholder="Bakery Packaging"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#F45121] text-white text-sm font-semibold cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
