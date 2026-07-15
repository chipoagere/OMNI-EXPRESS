/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the workspace root to this folder (there is a stray lockfile in the
  // user's home directory that Next would otherwise infer as the root).
  outputFileTracingRoot: import.meta.dirname,
  // Type errors block the build (production posture). ESLint is left to CI /
  // the editor so an unconfigured lint rule never blocks an urgent deploy.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // A financial back office must never be framed (clickjacking) or
          // have its responses MIME-sniffed.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Camera is used only by this app itself (AI ID scan capture).
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
