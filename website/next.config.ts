import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const apiUrl = (process.env.BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
const config: NextConfig = {
  output:'standalone',
  turbopack: { root: process.cwd() },
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  async redirects() { return [{ source: '/', destination: '/en', permanent: false }]; },
  async rewrites() {
    return [{ source: '/api/auth/:path*', destination: `${apiUrl}/api/auth/:path*` }];
  },
};
export default withNextIntl(config);
