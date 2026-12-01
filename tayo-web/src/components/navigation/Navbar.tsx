"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Menu, X, ArrowRight, LogOut, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const loggedInLinks = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Opportunities", href: "/opportunities" },
    { label: "Outreach", href: "/outreach" },
  ];

  const loggedOutLinks = [
    { label: "Career studio", href: "/studio" },
    { label: "The agents", href: "/#agents" },
    { label: "Opportunities", href: "/opportunities" },
  ];

  const currentLinks = isAuthenticated ? loggedInLinks : loggedOutLinks;

  return (
    <header className="sticky top-0 z-40 w-full pt-4 px-4 sm:px-6 pointer-events-none">
      <div className="max-w-[1180px] mx-auto">
        <nav
          className={cn(
            "pointer-events-auto transition-all duration-200 rounded-full px-5 py-2.5 flex items-center justify-between border",
            scrolled
              ? "bg-[#FCFBF8]/90 backdrop-blur-md border-[#E7E4DC] shadow-[0_2px_12px_rgba(0,0,0,0.04)]"
              : "bg-[#FCFBF8]/70 backdrop-blur-sm border-[#E7E4DC]/60 shadow-none"
          )}
          aria-label="Main Navigation"
        >
          {/* Brand Logo */}
          <Link
            href={isAuthenticated ? "/dashboard" : "/"}
            className="flex items-center max-sm:min-h-11 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 rounded-full py-0.5"
          >
            <Logo variant="lockup" size="md" />
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-7 text-xs font-medium text-[#666666]">
            {currentLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={cn(
                    "transition-colors py-1 hover:text-[#111111]",
                    isActive ? "text-[#111111] font-semibold" : "text-[#666666]"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Right Action Buttons */}
          <div className="hidden sm:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/5 hover:bg-black/10 text-xs font-medium text-[#111111] transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#666666]" />
                  <span>{user?.full_name?.split(" ")[0] || "Profile"}</span>
                </Link>
                <button
                  onClick={() => logout()}
                  title="Sign out"
                  className="p-1.5 rounded-full hover:bg-red-50 text-[#666666] hover:text-red-600 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-xs font-medium text-[#666666] hover:text-[#111111] px-2 py-1.5 transition-colors"
                >
                  Sign in
                </Link>
                <Button
                  size="sm"
                  variant="primary"
                  className="h-8 px-4 text-xs font-semibold gap-1.5 shadow-xs bg-[#111111] text-white hover:bg-black"
                  asChild
                >
                  <Link href="/signup">
                    Get started
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile Hamburger Toggle */}
          <div className="flex sm:hidden items-center gap-2">
            {!isAuthenticated ? (
              <Button
                size="sm"
                variant="primary"
                className="h-11 px-4 text-[13px] bg-[#111111] text-white"
                asChild
              >
                <Link href="/signup">Get started</Link>
              </Button>
            ) : (
              <Link
                href="/dashboard"
                className="inline-flex items-center min-h-11 text-[13px] font-medium px-3 rounded bg-black/5 text-[#111111]"
              >
                Dashboard
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-3 rounded-full hover:bg-black/5 text-[#111111] transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </nav>

        {/* Mobile Dropdown Panel */}
        {mobileMenuOpen && (
          <div className="pointer-events-auto sm:hidden mt-2 p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] shadow-lg flex flex-col gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
            {currentLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-h-11 text-[13px] font-medium text-[#444444] hover:text-[#111111] px-2 rounded-lg hover:bg-black/5"
              >
                {link.label}
              </Link>
            ))}
            <div className="h-[1px] bg-[#E7E4DC] my-1" />
            {isAuthenticated ? (
              <button
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                className="min-h-11 text-[13px] font-medium text-red-600 hover:text-red-700 px-2 text-left flex items-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-h-11 text-[13px] font-medium text-[#444444] hover:text-[#111111] px-2"
              >
                Sign in
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

