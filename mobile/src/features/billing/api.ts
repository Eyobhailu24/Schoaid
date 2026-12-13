import { api } from '../../lib/api/client';
import { auth, SITE_URL } from '../../lib/api/auth';
import type { Page } from '../../lib/api/pagination';
export type Price = { amount: number; currency: string; months: number };
export type Offer = Price & {
  code: string;
  planCode: string;
  planName: string;
  market: string | null;
  provider: 'stripe' | 'telebirr';
};
export type Plans = {
  stripe: Price | null;
  telebirr: Price | null;
  manual: boolean;
  direct: boolean;
  recipient: string | null;
  regional: Offer[];
};
export type Order = {
  id: string;
  ref: string;
  status: string;
  amount: string | number;
  currency: string;
  channel?: string;
  expiresAt: string;
  proofStatus: string | null;
  reviewReason: string | null;
};
export type Billing = {
  access: { active: boolean; endsAt: string | null };
  orders: Page<Order>;
  subscriptions: { status: string; endsAt: string; cancelAtEnd: boolean }[];
};
export type StoreBilling = {
  accountToken: string;
  googleAccountId: string;
  access: { active: boolean; endsAt: string | null };
  apple: { enabled: boolean; products: string[] };
  google: { enabled: boolean; products: string[]; packageName?: string };
  subscriptions: {
    id: string;
    provider: 'apple' | 'google';
    productId: string;
    active: boolean;
    autoRenew: boolean;
    endsAt: string;
  }[];
};
export function price(amount: number, currency: string, locale: string) {
  const digits =
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
    amount / 10 ** digits,
  );
}
export async function cardCheckout(locale: string, code?: string) {
  const result = await auth.$fetch<{ url: string }>('/subscription/upgrade', {
    method: 'POST',
    body: {
      plan: code ? 'premium-' + code : 'premium',
      successUrl: SITE_URL + '/' + locale + '/billing',
      cancelUrl: SITE_URL + '/' + locale + '/billing',
      returnUrl: SITE_URL + '/' + locale + '/billing',
    },
  });
  if (result.error || !result.data?.url)
    throw new Error(result.error?.message ?? 'Checkout is unavailable.');
  return result.data.url;
}
export async function cardPortal(locale: string) {
  const result = await auth.$fetch<{ url: string }>('/subscription/billing-portal', {
    method: 'POST',
    body: { returnUrl: SITE_URL + '/' + locale + '/billing' },
  });
  if (result.error || !result.data?.url)
    throw new Error(result.error?.message ?? 'Billing is unavailable.');
  return result.data.url;
}
export const verifyPurchase = (
  input:
    | { provider: 'apple'; transactionId: string }
    | { provider: 'google'; purchaseToken: string },
) =>
  api<{ verified: boolean; active: boolean }>('/mobile/billing/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  });
