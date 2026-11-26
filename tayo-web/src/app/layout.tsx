import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const viewport: Viewport = {
  themeColor: "#F8F7F3",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.TAYO_APP_ORIGIN || (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000")),
  title: "Tayo | Career Studio and InterviewShield",
  description:
    "Turn your experience into a job search, a tailored application and a focused interview plan. Run consent-based interviews with Tayo InterviewShield.",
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
    title: "Tayo | Career Studio and InterviewShield",
    description:
      "TAYO understands your profile, discovers relevant opportunities, and helps you take the next step.",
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
