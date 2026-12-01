import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cv-builder/ui', '@cv-builder/resume-schema', '@cv-builder/types'],
};

export default nextConfig;
