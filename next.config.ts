import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  /** Addresses from before projects had their own pages. */
  redirects: async () => [
    {
      source: "/workspace",
      has: [{ type: "query", key: "project", value: "(?<id>[\\w-]+)" }],
      destination: "/projects/:id",
      permanent: false,
    },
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
