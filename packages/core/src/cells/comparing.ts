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
/** What stands behind a piece in a text, if it is there. */
function after(text: string | undefined, piece: RegExp): string | undefined {
  const found = text === undefined ? null : piece.exec(text);
  return found === null ? undefined : text?.slice(found.index + found[0].length);
}
/**
 * Words with `*` for any letters and `?` for one, as the conditions of spreadsheets have them; `~*` is the sign itself. Each
 * piece between two `*` is looked for once from the left, so that no words take long.
 */
function likeOf(words: string): (text: string) => boolean {
  const pieces = [''];
  words.match(/~[*?~]|[\s\S]/gu)?.forEach((sign) => {
    if (sign === '*') {
      pieces.push('');
      return;
    }
    const own = sign.length === 2 && sign.startsWith('~') ? sign.slice(1) : sign;
    pieces.push((pieces.pop() ?? '') + (sign === '?' ? String.raw`[\s\S]` : RegExp.escape(own)));
  });
  const [first = '', ...others] = pieces;
  const last = others.pop();
  if (last === undefined) {
    const whole = new RegExp(`^${first}$`, 'iu');
    return (text) => whole.test(text);
  }
  const start = new RegExp(`^${first}`, 'iu');
  const middle = others.map((piece) => new RegExp(piece, 'iu'));
  const end = new RegExp(`${last}$`, 'iu');
  return (text) => {
    const rest = middle.reduce(after, after(text, start));
    return rest !== undefined && end.test(rest);
  };
}
/** What a condition such as `>=10`, `<>done`, `done` or `do*` holds for. `finds`: words alone need only be a part of it. */
export function testOf(condition: string, finds = false): (worth: Worth) => boolean {
  const { sign, rest = '' } =
    /^\s*(?<sign><>|<=|>=|[<>=])?(?<rest>.*)$/su.exec(condition.normalize('NFKC'))?.groups ?? {};
  const wanted = amountIn(rest.trim()) ?? rest.trim();
  if (sign === undefined && finds) {
    const part = rest.trim().toLocaleLowerCase();
    return (worth) => said(worth).normalize('NFKC').toLocaleLowerCase().includes(part);
  }
  if (sign === undefined || sign === '=' || sign === '<>') {
    if (typeof wanted === 'string' && /[*?]/u.test(wanted)) {
      const isLike = likeOf(wanted);
      // Only words are like others
      return (worth) =>
        (typeof worth === 'string' && isLike(worth.normalize('NFKC'))) !== (sign === '<>');
    }
    const isSame = (worth: Worth): boolean =>
      wanted === ''
        ? said(worth) === ''
        : worth !== undefined &&
          compared(typeof worth === 'boolean' ? said(worth) : worth, wanted) === 0;
    return (worth) => isSame(worth) !== (sign === '<>');
  }
  // `>10` says nothing of words
  return (worth) => typeof worth === typeof wanted && isSo(sign, worth, wanted);
}
