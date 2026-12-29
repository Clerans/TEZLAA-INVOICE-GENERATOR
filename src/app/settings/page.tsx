"use client";

import { useEffect, useState } from "react";
import { Building2, Landmark, ShieldCheck, Save, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";

export default function SettingsPage() {
  const [company, setCompany] = useState({
    name: "TEZLAA GLOBAL VENTURES (PVT) LTD",
    registrationNumber: "",
    taxNumber: "",
    email: "",
    phone: "",
    website: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    country: "Sri Lanka",
    logoUrl: "/brand/tezlaa-logo.png",
    signatureUrl: "",
  });

  const [bankAccount, setBankAccount] = useState({
    bankName: "",
    branchName: "",
    accountName: "TEZLAA GLOBAL VENTURES (PVT) LTD",
    accountNumber: "",
    swiftCode: "",
  });

  const [users, setUsers] = useState<
    Array<{ id: string; name: string; email: string; phone: string | null; role: string }>
  >([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Additional Admin creation via Mobile OTP
  const [newAdmin, setNewAdmin] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    otp: "",
  });
  const [otpMsg, setOtpMsg] = useState<string | null>(null);
  const [otpErr, setOtpErr] = useState<string | null>(null);

  async function loadSettings() {
    const res = await fetch("/api/settings");
    const data = await res.json();
    if (data.company) {
      setCompany({
        name: data.company.name || "",
        registrationNumber: data.company.registrationNumber || "",
        taxNumber: data.company.taxNumber || "",
        email: data.company.email || "",
        phone: data.company.phone || "",
        website: data.company.website || "",
        addressLine1: data.company.addressLine1 || "",
        addressLine2: data.company.addressLine2 || "",
        city: data.company.city || "",
        country: data.company.country || "Sri Lanka",
        logoUrl: data.company.logoUrl || "/brand/tezlaa-logo.png",
        signatureUrl: data.company.signatureUrl || "",
      });
      const defBank = data.company.bankAccounts?.[0];
      if (defBank) {
        setBankAccount({
          bankName: defBank.bankName || "",
          branchName: defBank.branchName || "",
          accountName: defBank.accountName || "",
          accountNumber: defBank.accountNumber || "",
          swiftCode: defBank.swiftCode || "",
        });
      }
    }
    setUsers(data.users ?? []);
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, bankAccount }),
      });
      if (res.ok) {
        setStatusMsg("Company & bank details saved.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSendAdminOtp() {
    setOtpErr(null);
    setOtpMsg(null);
    const res = await fetch("/api/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: newAdmin.phone, purpose: "ADMIN_CREATE" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOtpErr(data.error || "Failed to send OTP");
    } else {
      setOtpMsg(`OTP sent to ${data.phone} via TEZLAA SMS.`);
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setOtpErr(null);
    setOtpMsg(null);
    const res = await fetch("/api/auth/admin/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newAdmin, purpose: "ADMIN_CREATE" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOtpErr(data.error || "Failed to create admin");
    } else {
      setOtpMsg(`Admin "${data.user.name}" created successfully.`);
      setNewAdmin({ name: "", email: "", phone: "", password: "", otp: "" });
      loadSettings();
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#19202B]">Settings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure TEZLAA company profile, bank details, and Admin users
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-[#19202B]">
              <Building2 className="w-5 h-5 text-[#F45121]" />
              Company Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Company Name *</label>
                <input
                  required
                  value={company.name}
                  onChange={(e) => setCompany({ ...company, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone</label>
                <input
                  value={company.phone}
                  onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  value={company.email}
                  onChange={(e) => setCompany({ ...company, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Address Line 1</label>
                <input
                  value={company.addressLine1}
                  onChange={(e) => setCompany({ ...company, addressLine1: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">City</label>
                <input
                  value={company.city}
                  onChange={(e) => setCompany({ ...company, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Logo Path / URL</label>
                <input
                  value={company.logoUrl}
                  onChange={(e) => setCompany({ ...company, logoUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Signature Image URL</label>
                <input
                  value={company.signatureUrl}
                  onChange={(e) => setCompany({ ...company, signatureUrl: e.target.value })}
                  placeholder="/brand/signature.png"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-[#19202B]">
              <Landmark className="w-5 h-5 text-[#F45121]" />
              Bank Account Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Bank Name *</label>
                <input
                  required
                  value={bankAccount.bankName}
                  onChange={(e) => setBankAccount({ ...bankAccount, bankName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Branch</label>
                <input
                  value={bankAccount.branchName}
                  onChange={(e) => setBankAccount({ ...bankAccount, branchName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Account Name *</label>
                <input
                  required
                  value={bankAccount.accountName}
                  onChange={(e) => setBankAccount({ ...bankAccount, accountName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Account Number *</label>
                <input
                  required
                  value={bankAccount.accountNumber}
                  onChange={(e) =>
                    setBankAccount({ ...bankAccount, accountNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Company & Bank Settings"}
              </button>
            </div>
          </div>
        </form>

        {/* Admin Users + Mobile OTP Creation */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-5">
          <div className="flex items-center gap-2 text-base font-semibold text-[#19202B]">
            <ShieldCheck className="w-5 h-5 text-[#F45121]" />
            Admin Accounts (Mobile OTP Verified)
          </div>

          <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
            {users.map((u) => (
              <div key={u.id} className="px-4 py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-semibold text-[#19202B]">{u.name}</div>
                  <div className="text-xs text-slate-500">
                    {u.email} {u.phone ? `• ${u.phone}` : ""}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF3ED] text-[#F45121]">
                  {u.role}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateAdmin} className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <h3 className="text-sm font-semibold text-[#19202B]">
              Add New Admin via Notify.lk Mobile OTP
            </h3>
            {otpErr && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {otpErr}
              </div>
            )}
            {otpMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
                {otpMsg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Full Name"
                value={newAdmin.name}
                onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email Address"
                value={newAdmin.email}
                onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
              />
              <input
                required
                type="password"
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={newAdmin.password}
                onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
              />
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Mobile (0771234567)"
                  value={newAdmin.phone}
                  onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendAdminOtp}
                  className="px-3 py-2 rounded-lg bg-[#19202B] text-white text-xs font-semibold cursor-pointer"
                >
                  Send OTP
                </button>
              </div>
              <input
                required
                maxLength={6}
                placeholder="6-Digit OTP"
                value={newAdmin.otp}
                onChange={(e) => setNewAdmin({ ...newAdmin, otp: e.target.value.replace(/\D/g, "") })}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-sm font-mono"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#F45121] hover:bg-[#d94317] text-white text-sm font-semibold cursor-pointer"
              >
                Verify OTP & Create Admin
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
