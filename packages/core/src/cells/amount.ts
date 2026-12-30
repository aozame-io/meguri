/** Numbers as people write them into a table, and how a worked out one is written. */
const AMOUNT =
  /^(?<sign>[-+])?[¥\\$€£]?(?<whole>\d{1,3}(?:,\d{3})+|\d+)?(?<part>\.\d+)?(?<power>e[-+]?\d{1,3})?(?<unit>%|円)?$/iu;

/** The number that a cell says. `007` and `03-1234` are names, and no numbers. */
export function amountIn(text: string): number | undefined {
  if (text === '' || text.length > 40) return undefined;
  const plain = text
    .normalize('NFKC')
    .trim()
    .replace(/^[−–]/u, '-');
  const { sign, whole, part, power, unit } = AMOUNT.exec(plain)?.groups ?? {};
  if (whole === undefined && part === undefined) return undefined;
  if (whole !== undefined && /^0\d/u.test(whole)) return undefined;
  const value = Number(
    `${sign ?? ''}${(whole ?? '0').replaceAll(',', '')}${part ?? ''}${power ?? ''}`,
  );
  if (!Number.isFinite(value)) return undefined;
  return unit === '%' ? value / 100 : value;
}

/** `0.1 + 0.2` is `0.3` for whoever reads it: the digits after the twelfth are of the machine. */
export const amountText = (value: number): string => String(Number(value.toPrecision(12)));
