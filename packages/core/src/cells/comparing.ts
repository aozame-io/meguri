/** Which of two cells comes first, and what a condition holds for. */
import { amountIn } from './amount';
import { isWrong, said, type Worth } from './values';

const ORDER = ['number', 'string', 'boolean'];
/** Less than 0 when the first one is less. Numbers come before words. */
export function compared(a: Worth, b: Worth): number {
  const [one, other] = [a, b].map((worth) => (isWrong(worth) ? said(worth) : worth));
  if (typeof one === 'number' && typeof other === 'number') return one - other;
  if (one === undefined || other === undefined || typeof one === typeof other)
    return COLLATOR.compare(said(one), said(other));
  return ORDER.indexOf(typeof one) - ORDER.indexOf(typeof other);
}
/** `item 2` before `item 10`, and large and small letters are the same. */
const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'accent' });

const SIGNS: Readonly<Record<string, (difference: number) => boolean>> = {
  '=': (one) => one === 0,
  '<>': (one) => one !== 0,
  '<': (one) => one < 0,
  '<=': (one) => one <= 0,
  '>': (one) => one > 0,
  '>=': (one) => one >= 0,
};
export function isSo(sign: string, a: Worth, b: Worth): boolean {
  // An empty cell is 0 beside a number, and no words beside words
  const [one, other] = [
    a ?? (typeof b === 'number' ? 0 : ''),
    b ?? (typeof a === 'number' ? 0 : ''),
  ];
  return SIGNS[sign]?.(compared(one, other)) === true;
}
/** What a condition such as `>=10`, `<>done` or `done` holds for. `finds`: words alone need only be a part of it. */
export function testOf(condition: string, finds = false): (worth: Worth) => boolean {
  const { sign, rest = '' } =
    /^\s*(?<sign><>|<=|>=|[<>=])?(?<rest>.*)$/su.exec(condition.normalize('NFKC'))?.groups ?? {};
  const wanted = amountIn(rest.trim()) ?? rest.trim();
  if (sign === undefined && finds) {
    const part = rest.trim().toLocaleLowerCase();
    return (worth) => said(worth).normalize('NFKC').toLocaleLowerCase().includes(part);
  }
  if (sign === undefined || sign === '=' || sign === '<>') {
    const isSame = (worth: Worth): boolean =>
      wanted === '' ? said(worth) === '' : worth !== undefined && compared(worth, wanted) === 0;
    return (worth) => isSame(worth) !== (sign === '<>');
  }
  // `>10` says nothing of words
  return (worth) => typeof worth === typeof wanted && isSo(sign, worth, wanted);
}
