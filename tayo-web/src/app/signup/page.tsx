"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { ArrowRight, AlertCircle, Loader2, Sparkles, ShieldCheck } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const { signup, isAuthenticated } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    if (isAuthenticated) {
      router.push("/onboarding");
    }
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !password) {
      setError("Please fill out all fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      await signup({
        full_name: fullName,
        email,
        password,
        role: "MEMBER",
      });
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to create account. Please try a different email.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-[#E7E4DC] rounded-2xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          {/* Header */}
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs max-sm:text-[13px] font-semibold bg-[#EEF2FF] text-[#4F46E5] mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Start Your Journey
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
              Create your TAYO account
            </h1>
            <p className="text-xs max-sm:text-[13px] text-[#666666] mt-1">
              Your personalized AI career & research operating system
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-200 text-xs max-sm:text-[13px] text-red-700 flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs max-sm:text-[13px] font-medium text-[#444444] mb-1.5">
                Full Name
              </label>
              <Input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Lovelace"
                className="w-full max-sm:h-11 bg-[#FCFBF8] border-[#E7E4DC] text-sm focus:border-[#2563EB]"
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-xs max-sm:text-[13px] font-medium text-[#444444] mb-1.5">
                Email address
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ada@cambridge.edu"
                className="w-full max-sm:h-11 bg-[#FCFBF8] border-[#E7E4DC] text-sm focus:border-[#2563EB]"
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-xs max-sm:text-[13px] font-medium text-[#444444] mb-1.5">
                Password (min. 8 characters)
              </label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full max-sm:h-11 bg-[#FCFBF8] border-[#E7E4DC] text-sm focus:border-[#2563EB]"
                disabled={isLoading}
              />
            </div>

            <div className="pt-2">
              <div className="flex items-center gap-2 text-xs max-sm:text-[13px] text-[#666666] mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Isolated tenant workspace created automatically.</span>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 max-sm:h-11 bg-[#111111] text-white hover:bg-black font-semibold text-xs max-sm:text-[13px] gap-2 rounded-xl transition-all"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Setting up workspace...
                  </>
                ) : (
                  <>
                    Continue to CV Upload
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Footer Navigation */}
          <div className="mt-6 text-center text-xs max-sm:text-[13px] text-[#666666]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-6 max-sm:min-h-11 max-sm:min-w-11 font-semibold text-[#111111] hover:text-[#2563EB] underline transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-xs max-sm:text-[13px] text-[#666666]">
        TAYO V14.0 — Zero fabricated data. Authentic evidence extraction.
      </footer>
    </div>
  );
}
