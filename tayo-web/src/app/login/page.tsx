"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { ArrowRight, AlertCircle, Loader2, Sparkles, CheckCircle2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect to dashboard
  React.useEffect(() => {
    if (isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please provide both email and password.");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Failed to log in. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoFill = () => {
    setEmail("shashwat@tayo.ai");
    setPassword("TayoSecure2026!");
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#E7E4DC] rounded-2xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          {/* Header */}
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#2563EB] mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              TAYO Identity Access
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
              Welcome back
            </h1>
            <p className="text-xs text-[#666666] mt-1">
              Sign in to your career and research workspace
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#444444] mb-1.5">
                Email address
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full bg-[#FCFBF8] border-[#E7E4DC] text-sm focus:border-[#2563EB]"
                disabled={isLoading}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#444444]">
                  Password
                </label>
                <span className="text-[11px] text-[#888888]">
                  PBKDF2 encrypted
                </span>
              </div>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#FCFBF8] border-[#E7E4DC] text-sm focus:border-[#2563EB]"
                disabled={isLoading}
              />
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 mt-2 bg-[#111111] text-white hover:bg-black font-semibold text-xs gap-2 rounded-xl transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying session...
                </>
              ) : (
                <>
                  Sign in to TAYO
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>

          {/* Quick Demo Pre-fill for Testing */}
          <div className="mt-6 pt-6 border-t border-[#F0EDE6]">
            <button
              type="button"
              onClick={handleDemoFill}
              className="w-full py-2 px-3 text-xs text-[#555555] bg-[#F8F7F3] hover:bg-[#F0EDE6] border border-[#E7E4DC] rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Fill verified account (shashwat@tayo.ai)
            </button>
          </div>

          {/* Footer Navigation */}
          <div className="mt-6 text-center text-xs text-[#666666]">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#111111] hover:text-[#2563EB] underline transition-colors"
            >
              Create account
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-[#888888]">
        TAYO V14.0 — Strict tenant isolation & Human Approval Gate enforced.
      </footer>
    </div>
  );
}
