import type { NextConfig } from 'next';

const config: NextConfig = {
  // The catalog uses precompressed WebP assets served directly by Vercel Services.
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
