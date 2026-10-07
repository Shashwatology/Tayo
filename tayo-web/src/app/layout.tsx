import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#F8F7F3",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "TAYO — From potential to opportunity",
  description:
    "TAYO understands your profile, discovers relevant opportunities, and helps you take the next step — from research to applications.",
  keywords: [
    "TAYO",
    "opportunity intelligence",
    "research internships",
    "fellowships",
    "career operating system",
    "academic matching",
  ],
  authors: [{ name: "TAYO" }],
  openGraph: {
    title: "TAYO — From potential to opportunity",
    description:
      "TAYO understands your profile, discovers relevant opportunities, and helps you take the next step.",
    type: "website",
  },
};

import { AuthProvider } from "@/lib/auth-context";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased selection:bg-black selection:text-white`}
    >
      <body className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
