"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Phone, ShieldCheck, User, Mail, Lock, CheckCircle2 } from "lucide-react";

export default function AdminSetupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSendOtp() {
    setError(null);
    setSuccess(null);
    setSendingOtp(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "ADMIN_SETUP" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send OTP");
      } else {
        setOtpSent(true);
        setSuccess(`6-digit OTP sent to ${data.phone} via TEZLAA SMS.`);
      }
    } catch {
      setError("Network error sending OTP.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/auth/admin/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          otp,
          purpose: "ADMIN_SETUP",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create Admin account");
      } else {
        setSuccess("Admin account created! Redirecting to login...");
        setTimeout(() => router.push("/login"), 1200);
      }
    } catch {
      setError("Network error creating Admin account.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] px-4 py-10">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-8">
        <div className="flex flex-col items-center mb-6">
          <img src="/brand/tezlaa-logo.png" alt="TEZLAA" className="h-14 w-14 object-contain mb-3" />
          <h1 className="text-xl font-bold text-[#19202B]">Create Admin Account</h1>
          <p className="text-sm text-slate-500 mt-1 text-center">
            Verify your mobile number via Notify.lk SMS OTP to initialize TEZLAA Invoice Manager.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Admin Name"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@tezlaa.lk"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1">
              Mobile Number (Sri Lanka)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0771234567"
                  className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
                />
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={sendingOtp || !phone.trim()}
                className="px-4 py-2.5 rounded-lg bg-[#19202B] hover:bg-slate-800 text-white text-sm font-medium transition disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {sendingOtp ? "Sending..." : otpSent ? "Resend OTP" : "Send OTP"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1">6-Digit SMS OTP</label>
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating || otp.length !== 6}
            className="w-full py-2.5 px-4 rounded-lg bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
          >
            {creating ? "Verifying & Creating Admin..." : "Verify OTP & Create Admin"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="text-[#F45121] font-medium hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
