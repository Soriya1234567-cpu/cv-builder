/** Formats KHR integer amounts cleanly and USD cent amounts as $X.XX USD. */
export function formatPaymentAmount(amountCents: number, currency: string): string {
  const code = (currency || 'USD').toUpperCase();
  if (code === 'KHR') {
    return `${Math.round(amountCents).toLocaleString('en-US')} KHR`;
  }
  return `$${(amountCents / 100).toFixed(2)} ${code}`;
}
