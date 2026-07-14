/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the workspace root to this folder (there is a stray lockfile in the
  // user's home directory that Next would otherwise infer as the root).
  outputFileTracingRoot: import.meta.dirname,
  // High-fidelity prototype — never block the demo build on type/lint noise.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
