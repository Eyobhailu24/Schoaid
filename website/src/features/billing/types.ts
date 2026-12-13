import type { Page } from '@/lib/api/pagination';
export type Plans = {
    stripe: {
        amount: number;
        currency: string;
        months: number;
    } | null;
    telebirr: {
        amount: number;
        currency: string;
        months: number;
    } | null;
    regional: {
        code: string;
        planCode?: string;
        planName?: string;
        market: string | null;
        currency: string;
        provider: 'stripe' | 'telebirr';
        amount: string;
        months: number;
    }[];
    manual: boolean;
    direct: boolean;
    recipient: string;
};
export type PaymentOrder = {
    id: string;
    ref: string;
    amount: string;
    currency: string;
    status: string;
    months: number;
    expiresAt: string;
    createdAt: string;
    proofStatus: string | null;
    reviewReason: string | null;
    channel?: 'direct' | 'manual';
};
export type Billing = {
    storeSubscriptions?:{id:string;provider:'apple'|'google';productId:string;active:boolean;autoRenew:boolean;endsAt:string}[];
    access: {
        active: boolean;
        endsAt: string | null;
    };
    orders: Page<PaymentOrder>;
    subscriptions: {
        status: string;
        endsAt: string | null;
        cancelAtEnd: boolean;
    }[];
};
export function price(amount: number, currency: string, locale: string) {
    const format = new Intl.NumberFormat(locale, { style: 'currency', currency: currency.toUpperCase() });
    return format.format(amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}
