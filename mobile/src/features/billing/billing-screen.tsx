import { statusText } from '../../i18n/status';
import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { randomUUID } from 'expo-crypto';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Action,
  Card,
  Field,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { PageNavigation } from '../../components/ui/page-navigation';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
import { useAccount, useRemote, useSave } from '../../lib/query/remote';
import { distribution } from '../../lib/distribution';
import { useUpload } from '../account/use-upload';
import { api } from '../../lib/api/client';
import { cardCheckout, cardPortal, price, type Plans, type Billing, type Order } from './api';
const StorePurchases = lazy(() => import('./store-purchases'));
class StoreBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
export function BillingScreen() {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    account = useAccount(),
    [page, setPage] = useState(1),
    billing = useRemote<Billing>('/billing?page=' + page),
    plans = useRemote<Plans>('/billing/plans', distribution === 'direct', false),
    client = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: ['account'] });
    }, [client]),
  );
  return (
    <Screen scrollKey={page}>
      <Hero title={t.billing} />
      {!account.user ? (
        <Action label={t.signIn} onPress={() => router.push('/sign-in')} />
      ) : (
        <>
          <Card>
            <Text style={s.title}>{billing.data?.access.active ? t.premium : t.free}</Text>
            {billing.data?.access.endsAt && (
              <Text style={s.body}>
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(new Date(billing.data.access.endsAt))}
              </Text>
            )}
          </Card>
          {distribution === 'store' ? (
            <StoreBoundary fallback={<Notice error={t.storeUnavailable} />}>
              <Suspense fallback={<Loading />}>
                {Constants.executionEnvironment === 'storeClient' ? (
                  <Notice error={t.storeUnavailable} />
                ) : (
                  <StorePurchases key={account.user.id} />
                )}
              </Suspense>
            </StoreBoundary>
          ) : plans.data ? (
            <DirectOffers plans={plans.data} active={billing.data?.access.active ?? false} />
          ) : (
            <>
              <Loading />
              <Notice error={plans.error} />
            </>
          )}
          {billing.data?.orders.items.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
          <PageNavigation
            data={billing.data?.orders}
            pending={billing.isFetching}
            onPage={setPage}
          />
          <Notice error={billing.error} />
        </>
      )}
    </Screen>
  );
}
function DirectOffers({ plans, active }: { plans: Plans; active: boolean }) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    client = useQueryClient(),
    [order, setOrder] = useState<{ id: string; ref: string; amount: number; url: string | null }>(),
    [attempt, setAttempt] = useState({ key: randomUUID(), code: '', channel: '' });
  const checkout = useMutation({
    mutationFn: async ({
      provider,
      code,
      channel,
    }: {
      provider: 'stripe' | 'telebirr';
      code?: string;
      channel?: 'direct' | 'manual';
    }) => {
      if (provider === 'stripe') {
        await WebBrowser.openBrowserAsync(await cardCheckout(locale, code));
        return;
      }
      let key = attempt.key;
      if (attempt.code !== (code ?? '') || attempt.channel !== channel) {
        key = randomUUID();
        setAttempt({ key, code: code ?? '', channel: channel ?? '' });
      }
      const data = await api<{ id: string; ref: string; amount: number; url: string | null }>(
        '/billing/orders',
        { method: 'POST', body: JSON.stringify({ key, channel, locale, priceCode: code }) },
      );
      setOrder(data);
      if (data.url) await WebBrowser.openBrowserAsync(data.url);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
  });
  const portal = useMutation({
    mutationFn: async () => WebBrowser.openBrowserAsync(await cardPortal(locale)),
  });
  const offers = plans.regional ?? [];
  return (
    <>
      <Notice error={checkout.error ?? portal.error} />
      {plans.stripe && (
        <Card>
          <Text style={s.label}>
            {t.premium + ' · ' + price(plans.stripe.amount, plans.stripe.currency, locale)}
          </Text>
          <Action
            label={t.subscribe}
            disabled={active || checkout.isPending}
            onPress={() => checkout.mutate({ provider: 'stripe' })}
          />
        </Card>
      )}
      {plans.telebirr && (
        <Card>
          <Text style={s.label}>
            {'Telebirr · ' + price(plans.telebirr.amount, plans.telebirr.currency, locale)}
          </Text>
          {plans.direct && (
            <Action
              label={t.direct}
              disabled={active || checkout.isPending}
              onPress={() => checkout.mutate({ provider: 'telebirr', channel: 'direct' })}
            />
          )}
          {plans.manual && (
            <Action
              label={t.manual}
              outline
              disabled={active || checkout.isPending}
              onPress={() => checkout.mutate({ provider: 'telebirr', channel: 'manual' })}
            />
          )}
        </Card>
      )}
      {offers.map((offer) => (
        <Card key={offer.code}>
          <Text style={s.label}>
            {offer.planName + ' · ' + price(Number(offer.amount), offer.currency, locale)}
          </Text>
          <Text style={s.body}>
            {new Intl.NumberFormat(locale).format(offer.months) + ' ' + t.months}
          </Text>
          {offer.provider === 'stripe' ? (
            <Action
              label={t.subscribe}
              disabled={active || checkout.isPending}
              onPress={() => checkout.mutate({ provider: 'stripe', code: offer.code })}
            />
          ) : (
            <>
              {plans.direct && (
                <Action
                  label={t.direct}
                  disabled={active || checkout.isPending}
                  onPress={() =>
                    checkout.mutate({ provider: 'telebirr', code: offer.code, channel: 'direct' })
                  }
                />
              )}
              {plans.manual && (
                <Action
                  label={t.manual}
                  outline
                  disabled={active || checkout.isPending}
                  onPress={() =>
                    checkout.mutate({ provider: 'telebirr', code: offer.code, channel: 'manual' })
                  }
                />
              )}
            </>
          )}
        </Card>
      ))}
      {order && !order.url && <Proof orderId={order.id} recipient={plans.recipient} />}
      {plans.stripe && (
        <Action
          label={t.manageSubscription}
          outline
          disabled={portal.isPending}
          onPress={() => portal.mutate()}
        />
      )}
    </>
  );
}
function Proof({ orderId, recipient }: { orderId: string; recipient?: string | null }) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    [reference, setReference] = useState(''),
    [fileId, setFileId] = useState<string>(),
    upload = useUpload(),
    save = useSave('/billing/orders/' + orderId + '/proofs');
  return (
    <Card>
      {recipient && (
        <Text selectable style={s.body}>
          {recipient}
        </Text>
      )}
      <Field label={t.reference} value={reference} onChangeText={setReference} maxLength={100} />
      <Action
        label={upload.busy ? t.uploading : t.upload}
        outline
        disabled={upload.busy}
        onPress={() =>
          void upload
            .upload('/uploads', { purpose: 'payment_proof' })
            .then((id) => setFileId(id))
            .catch(() => {})
        }
      />
      <Action
        label={t.submit}
        disabled={save.isPending || upload.busy || (reference.trim().length < 5 && !fileId)}
        onPress={() =>
          save.mutate({
            ...(reference.trim() ? { reference: reference.trim() } : {}),
            ...(fileId ? { fileId } : {}),
          })
        }
      />
      <Notice
        error={save.error ?? upload.error}
        success={save.isSuccess ? t.success : fileId ? t.saved : undefined}
      />
    </Card>
  );
}
function OrderCard({ order }: { order: Order }) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    check = useSave('/billing/reconcile/' + order.ref);
  return (
    <Card>
      <Text selectable style={s.label}>
        {order.ref}
      </Text>
      <Text style={s.body}>{price(Number(order.amount), order.currency, locale)}</Text>
      <Text style={s.body}>{statusText(locale, order.proofStatus ?? order.status)}</Text>
      {order.reviewReason && <Text style={s.body}>{order.reviewReason}</Text>}
      {distribution === 'direct' && order.status === 'pending' && order.channel === 'direct' && (
        <Action
          label={t.reconcile}
          outline
          disabled={check.isPending}
          onPress={() => check.mutate({})}
        />
      )}
      {distribution === 'direct' &&
        order.channel === 'manual' &&
        order.status === 'pending' &&
        new Date(order.expiresAt).getTime() > Date.now() &&
        (!order.proofStatus || order.proofStatus === 'needs_new_proof') && (
          <Proof orderId={order.id} />
        )}
      <Notice error={check.error} />
    </Card>
  );
}
