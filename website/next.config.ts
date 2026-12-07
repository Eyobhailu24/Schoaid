import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const config: NextConfig = {
  output:'standalone',
  images: { qualities: [75, 90] },
  turbopack: { root: process.cwd() },
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{ source: '/:locale(en|am)/:path(forgot-password|reset-password|verify-email)', headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'private, no-store' },
    ] }];
  },
  async redirects() { return [{ source: '/', destination: '/en', permanent: false }]; },
};
export default withNextIntl(config);
