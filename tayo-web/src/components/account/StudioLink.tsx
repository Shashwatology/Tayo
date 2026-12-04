"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { firebaseReady, useTayoAccount } from "@/lib/account/client";

export function StudioLink({ className, children }: { className?: string; children?: ReactNode }) {
  const { user } = useTayoAccount();
  return (
    <Link className={className} href="/studio">
      {user || !firebaseReady ? "Open studio" : "Sign in to Studio"}
      {children}
    </Link>
  );
}
