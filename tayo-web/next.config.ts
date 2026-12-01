import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // These reach for Node's own modules (sockets, streams, zip), so they are loaded as they are.
  serverExternalPackages: ["nodemailer", "exceljs"],
  async redirects() {
    // The handoff's first address was a static file; the page is now /handoff.
    return [
      {
        source: "/handoff/index.html",
        destination: "/handoff",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
