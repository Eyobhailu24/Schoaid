import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Text } from 'react-native';
import { useIAP, type Purchase, type ProductSubscription } from 'expo-iap';
import { useQueryClient } from '@tanstack/react-query';
import { Action, Card, Loading, Notice, useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
import { useRemote } from '../../lib/query/remote';
import { verifyPurchase, type StoreBilling } from './api';
export default function StorePurchases() {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    client = useQueryClient(),
    config = useRemote<StoreBilling>('/mobile/billing'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false),
    [pending, setPending] = useState(false);
  const processing = useRef(new Set<string>()),
    confirmed = useRef(new Set<string>());
  const iap = useIAP({
    onPurchaseSuccess: (purchase) => {
      void confirm(purchase);
    },
    onPurchaseError: (e) => {
      setBusy(false);
      if (e.code !== 'user-cancelled') setError(e.message);
    },
    onError: (e) => {
      setError(e.message);
      setBusy(false);
    },
  });
  async function confirm(purchase: Purchase) {
    if (purchase.purchaseState !== 'purchased') {
      setPending(true);
      setBusy(false);
      return;
    }
    if (confirmed.current.has(purchase.id) || processing.current.has(purchase.id)) return;
    processing.current.add(purchase.id);
    setPending(false);
    setBusy(true);
    setError('');
    try {
      if (purchase.storeId === 'apple') {
        const transactionId = 'transactionId' in purchase ? purchase.transactionId : purchase.id;
        if (!transactionId) throw new Error(t.serverError);
        await verifyPurchase({ provider: 'apple', transactionId });
      } else if (purchase.storeId === 'play' && purchase.purchaseToken) {
        await verifyPurchase({ provider: 'google', purchaseToken: purchase.purchaseToken });
      } else throw new Error(t.storeUnavailable);
      await iap.finishTransaction({ purchase, isConsumable: false });
      confirmed.current.add(purchase.id);
      setSuccess(true);
      await client.invalidateQueries({ queryKey: ['account'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : t.serverError);
    } finally {
      processing.current.delete(purchase.id);
      setBusy(false);
    }
  }
  const provider = Platform.OS === 'ios' ? config.data?.apple : config.data?.google,
    products = provider?.products ?? [],
    signature = products.join('|');
  useEffect(() => {
    if (iap.connected && provider?.enabled && signature)
      void iap
        .fetchProducts({ skus: signature.split('|'), type: 'subs' })
        .catch((e) => setError(e.message));
  }, [iap.connected, provider?.enabled, signature]);
  useEffect(() => {
    for (const p of iap.availablePurchases) void confirm(p);
  }, [iap.availablePurchases]);
  async function buy(product: ProductSubscription) {
    if (!config.data || busy) return;
    setBusy(true);
    setSuccess(false);
    setPending(false);
    setError('');
    try {
      await iap.requestPurchase({
        type: 'subs',
        request:
          Platform.OS === 'ios'
            ? {
                apple: {
                  sku: product.id,
                  appAccountToken: config.data.accountToken,
                  andDangerouslyFinishTransactionAutomatically: false,
                },
              }
            : {
                google: {
                  skus: [product.id],
                  obfuscatedAccountId: config.data.googleAccountId,
                  subscriptionOffers:
                    product.platform === 'android'
                      ? product.subscriptionOffers
                          .filter((x) => x.offerTokenAndroid)
                          .slice(0, 1)
                          .map((x) => ({ sku: product.id, offerToken: x.offerTokenAndroid! }))
                      : [],
                },
              },
      });
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : t.serverError);
    }
  }
  if (config.isPending) return <Loading />;
  return (
    <>
      <Notice error={config.error ?? error} success={success ? t.success : undefined} />
      {!provider?.enabled ? (
        <Text style={s.body}>{t.storeUnavailable}</Text>
      ) : (
        <>
          {iap.subscriptions.map((product) => (
            <Card key={product.id}>
              <Text style={s.title}>{product.title}</Text>
              <Text style={s.body}>{product.description}</Text>
              <Text style={s.label}>{product.displayPrice}</Text>
              <Action
                label={t.subscribe}
                disabled={!iap.connected || busy || !!config.data?.access.active}
                onPress={() => void buy(product)}
              />
            </Card>
          ))}
          {!iap.connected && (
            <Action label={t.retry} outline onPress={() => void iap.reconnect()} />
          )}
          <Action
            label={t.restorePurchases}
            outline
            disabled={!iap.connected || busy}
            onPress={() => {
              setError('');
              void iap
                .restorePurchases()
                .then(() => iap.getAvailablePurchases())
                .catch((e) => setError(e.message));
            }}
          />
          {(busy || pending) && (
            <Text accessibilityLiveRegion="polite" style={s.body}>
              {t.purchasePending}
            </Text>
          )}
          <Action
            label={t.manageSubscription}
            outline
            onPress={() =>
              void Linking.openURL(
                Platform.OS === 'ios'
                  ? 'https://apps.apple.com/account/subscriptions'
                  : 'https://play.google.com/store/account/subscriptions?package=' +
                      encodeURIComponent(config.data?.google.packageName ?? 'app.escholar.mobile'),
              ).catch(() => setError(t.serverError))
            }
          />
        </>
      )}
    </>
  );
}
