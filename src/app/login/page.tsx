"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasAdmin, setHasAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/setup/status")
      .then((r) => r.json())
      .then((data) => setHasAdmin(Boolean(data.hasAdmin)))
      .catch(() => setHasAdmin(true));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        setError("Invalid email or password.");
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-8">
        <div className="flex flex-col items-center mb-8">
          <img src="/brand/tezlaa-logo.png" alt="TEZLAA" className="h-16 w-16 object-contain mb-3" />
          <h1 className="text-xl font-bold text-[#19202B]">TEZLAA Invoice Manager</h1>
          <p className="text-sm text-slate-500 mt-1">Sign in to manage invoices and customers</p>
        </div>

        {hasAdmin === false && (
          <div className="mb-6 rounded-xl bg-[#FFF3ED] border border-[#F45121]/30 p-4 text-sm">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#F45121] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#19202B]">First-time setup required</p>
                <p className="text-slate-600 mt-0.5">
                  No Admin account exists yet. Create your Admin account using Mobile OTP verification.
                </p>
                <Link
                  href="/setup"
                  className="inline-flex items-center gap-1.5 mt-2 font-semibold text-[#F45121] hover:underline"
                >
                  Create Admin Account <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#19202B] mb-1.5">Email Address</label>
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
            <label className="block text-sm font-medium text-[#19202B] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-[#E2E8F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#F45121]/30 focus:border-[#F45121]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#F45121] hover:bg-[#d94317] text-white font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
