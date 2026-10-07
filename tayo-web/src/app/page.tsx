"use client";

import React, { useState } from "react";
import { TayoLoader } from "@/components/brand/TayoLoader";
import { Navbar } from "@/components/navigation/Navbar";
import { Hero } from "@/components/hero/Hero";
import { ProblemSection } from "@/components/sections/ProblemSection";
import { SignatureScrollStory } from "@/components/sections/SignatureScrollStory";
import { ProductArchitecture } from "@/components/sections/ProductArchitecture";
import { WhyTayoSection } from "@/components/sections/WhyTayoSection";
import { AgentActivitySection } from "@/components/sections/AgentActivitySection";
import { IntegrationsHubSection } from "@/components/sections/IntegrationsHubSection";
import { ProductWorkspaceDemo } from "@/components/sections/ProductWorkspaceDemo";
import { TrustPrivacySection } from "@/components/sections/TrustPrivacySection";
import { PricingSection } from "@/components/sections/PricingSection";
import { FaqSection } from "@/components/sections/FaqSection";
import { FinalCta } from "@/components/sections/FinalCta";
import { Footer } from "@/components/sections/Footer";
import { motion, AnimatePresence } from "framer-motion";

export default function Home() {
  const [loading, setLoading] = useState(true);

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col selection:bg-black selection:text-white">
      {/* Signature TAYO Loader Animation (2.0–2.5s choreographed reveal) */}
      <AnimatePresence>
        {loading && (
          <TayoLoader onComplete={() => setLoading(false)} />
        )}
      </AnimatePresence>

      {/* Main Landing Experience */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: loading ? 0 : 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1 flex flex-col w-full"
      >
        {/* 1. NAV */}
        <Navbar />

        {/* 2 & 3. HERO + PRODUCT EXPERIENCE (Hero Anchor) */}
        <Hero />

        {/* 4. THE PROBLEM (The Bottleneck) */}
        <ProblemSection />

        {/* 5. THE 6-STAGE SCROLL STORY (From Potential → Opportunity) */}
        <SignatureScrollStory />

        {/* 6. PRODUCT ARCHITECTURE (Customer-facing 5 Layers) */}
        <ProductArchitecture />

        {/* 7. WHY TAYO (Signature Reasoning Matrix) */}
        <WhyTayoSection />

        {/* 8. AGENT ACTIVITY (Observable System Telemetry) */}
        <AgentActivitySection />

        {/* 8B. EXTERNAL INTELLIGENCE & SERVICE INTEGRATIONS HUB (V13.0) */}
        <IntegrationsHubSection />

        {/* 9. REAL PRODUCT (Interactive Workspace Demo) */}
        <ProductWorkspaceDemo />

        {/* 10. TRUST & PRIVACY */}
        <TrustPrivacySection />

        {/* 11. PRICING */}
        <PricingSection />

        {/* 12. FAQ */}
        <FaqSection />

        {/* 13. FINAL CTA */}
        <FinalCta />

        {/* 14. FOOTER */}
        <Footer />
      </motion.div>
    </main>
  );
}
