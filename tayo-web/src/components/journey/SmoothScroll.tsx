"use client";

import { useEffect } from "react";
import "lenis/dist/lenis.css";

/**
 * Scroll feel for the landing page only: eased wheel scrolling (Lenis) and
 * sections that rise into place as they enter the screen.
 *
 * Touch scrolling stays native, and people who ask for reduced motion get
 * neither effect. Without JavaScript nothing is ever hidden.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const page = document.getElementById("top");
    if (!page) return;

    let stopped = false;
    let destroy: (() => void) | undefined;
    import("lenis")
      .then(({ default: Lenis }) => {
        if (stopped) return;
        const lenis = new Lenis({
          autoRaf: true,
          anchors: true,
          stopInertiaOnNavigate: true,
          lerp: 0.11,
        });
        destroy = () => lenis.destroy();
      })
      .catch(() => {
        /* Native scrolling is a fine fallback. */
      });

    const targets = Array.from(
      page.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-in", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );
    // Anything already on screen stays put; only what is below starts hidden.
    for (const target of targets) {
      if (target.getBoundingClientRect().top < window.innerHeight * 0.9)
        target.setAttribute("data-in", "");
      else observer.observe(target);
    }
    page.setAttribute("data-fx", "");

    return () => {
      stopped = true;
      destroy?.();
      observer.disconnect();
      page.removeAttribute("data-fx");
      for (const target of targets) target.removeAttribute("data-in");
    };
  }, []);
  return null;
}
