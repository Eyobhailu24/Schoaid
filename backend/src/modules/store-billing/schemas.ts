import { z } from 'zod';
export const storePurchase = z.discriminatedUnion('provider', [
  z.object({ provider: z.literal('apple'), transactionId: z.string().regex(/^\d{1,40}$/) }),
  z.object({ provider: z.literal('google'), purchaseToken: z.string().min(10).max(6000) }),
]);
export type StorePurchase = z.infer<typeof storePurchase>;
export type OrderedSubscription = VerifiedSubscription & { verificationOrder: number };
export type VerifiedSubscription = {
  provider: 'apple' | 'google';
  environment: 'sandbox' | 'production';
  reference: string;
  replacedReference?: string;
  accountToken: string;
  productId: string;
  planCode: string;
  startsAt: Date;
  endsAt: Date;
  active: boolean;
  autoRenew: boolean;
  verifiedAt: Date;
};
