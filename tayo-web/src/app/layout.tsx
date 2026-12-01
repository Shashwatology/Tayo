import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { siteUrl } from "@/lib/site";

export const viewport: Viewport = {
  themeColor: "#F8F7F3",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Tayo | Career Studio and InterviewShield",
  description:
    "Turn your experience into a job search, a tailored application and a focused interview plan. Run consent-based interviews with Tayo InterviewShield.",
  keywords: [
    "Tayo",
    "career studio",
    "résumé",
    "job search",
    "interview preparation",
    "InterviewShield",
  ],
  authors: [{ name: "TAYO" }],
  openGraph: {
    title: "Tayo | Career Studio and InterviewShield",
    description:
      "Turn your experience into a job search, a tailored application and a focused interview plan.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="antialiased selection:bg-black selection:text-white"
    >
      <body className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
