/** A scale as people read it: `125%`. */
export function percentOf(scale: number, locale: string): string {
  const options = { style: 'percent', maximumFractionDigits: 0 } as const;
  try {
    return new Intl.NumberFormat(locale, options).format(scale);
  } catch {
    // A locale that `Intl` does not take
    return new Intl.NumberFormat('en', options).format(scale);
  }
}
