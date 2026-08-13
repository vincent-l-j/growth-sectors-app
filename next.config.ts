import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // DigitalOcean App Platform serves this as a static_site component, so the
  // whole app is prerendered to ./out at build time. No Node server runs in
  // production, which is why nothing in src/ may use server-only features
  // (route handlers, middleware, ISR, next/image with the default loader).
  output: "export",
  outputFileTracingRoot: __dirname,
  images: { unoptimized: true },
  // Static hosts serve /cluster/foo/index.html, so ask Next for that shape.
  trailingSlash: true,
  eslint: {
    // Linting is its own CI job; running it again inside `next build` just
    // makes the build slower and the failure harder to read.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
