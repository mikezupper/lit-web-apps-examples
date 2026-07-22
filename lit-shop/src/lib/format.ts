const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Prices are integer cents everywhere; formatting is the only place they become dollars. */
export const formatPrice = (cents: number): string => usd.format(cents / 100);
