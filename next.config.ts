import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    const api = process.env.BRIEFREADY_API || "http://127.0.0.1:8000";
    return [{source: "/collab-api/:path*", destination: api + "/api/collab/:path*"}];
  },
  async headers() {
    return ["/review", "/collaborate"].map(source => ({source, headers: [
      {key: "Referrer-Policy", value: "no-referrer"},
      {key: "X-Frame-Options", value: "DENY"},
      {key: "X-Robots-Tag", value: "noindex, nofollow"},
    ]}));
  },
  /** Addresses from before projects had their own pages. */
  redirects: async () => [
    {
      source: "/workspace",
      has: [{ type: "query", key: "project", value: "(?<id>[\\w-]+)" }],
      destination: "/projects/:id",
      permanent: false,
    },
    { source: "/projects/:id/analysis", destination: "/projects/:id/check", permanent: false },
    { source: "/projects/:id/communication", destination: "/projects/:id/send", permanent: false },
    { source: "/projects/:id/review", destination: "/projects/:id/send", permanent: false },
    { source: "/workspace", destination: "/projects/new", permanent: false },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
