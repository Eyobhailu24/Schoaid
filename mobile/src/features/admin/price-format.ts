export function currencyDigits(currency: string) {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}
export function parsePriceAmount(
  value: string,
  currency: string,
  maximum = 100000000,
  minimum = 1,
): number | null {
  const digits = currencyDigits(currency),
    text = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > digits) return null;
  const amount =
    BigInt(whole) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits, '0') || '0');
  return amount >= BigInt(minimum) && amount <= BigInt(maximum) ? Number(amount) : null;
}
