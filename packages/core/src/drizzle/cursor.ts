/** The place in a text of TypeScript where its reader is. */
import { DiagramError, tooLarge } from '../file/error';
import { MOST } from '../outside';
import { lineAt, tokensIn, type Token } from './tokens';

const OPEN = new Set(['(', '[', '{']);
const CLOSE: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };
const ENDS = new Set([',', ')', ']', '}', ';']);

/** Goes through the signs and names of a text, past brackets and types. */
export function cursorOf(text: string) {
  const tokens = tokensIn(text);
  if (tokens.length > MOST.list) throw tooLarge('the text is too long');
  const last = tokens.at(-1) ?? { kind: 'end', text: '', start: 0, end: 0, isFirst: true };
  /** `at` is the token where it reads, and `inside` in how many brackets. There a new line ends nothing. */
  const place = { at: 0, inside: 0 };
  const now = (ahead = 0): Token => tokens[place.at + ahead] ?? last;
  const isSign = (sign: string, ahead = 0): boolean =>
    now(ahead).kind === 'sign' && now(ahead).text === sign;
  const isOver = (): boolean => now().kind === 'end';
  const broken = (what: string, where = now().start): DiagramError =>
    new DiagramError(what, { line: lineAt(text, where) });
  const take = (sign: string): void => {
    if (!isSign(sign)) throw broken(`there is no ${sign}`);
    place.at += 1;
  };
  const isOpen = (): boolean => now().kind === 'sign' && OPEN.has(now().text);
  /** Goes past what is in brackets, to the token behind them. */
  const pass = (): void => {
    const { start } = now();
    const open: string[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- stops at the bracket that closes the first one
    do {
      const { kind, text: sign } = now();
      if (isOver()) throw broken('a bracket has no end', start);
      if (kind === 'sign' && OPEN.has(sign)) open.push(CLOSE[sign] ?? '');
      else if (kind === 'sign' && sign === open.at(-1)) open.pop();
      place.at += 1;
    } while (open.length > 0);
  };
  /** Goes past `<…>` of types when that is what stands here, and says so. */
  const passTypes = (): boolean => {
    const from = place.at;
    let open = 0;
    // oxlint-disable-next-line no-restricted-syntax -- stops at the sign that closes the first one
    do {
      if (isOver() || isSign(';')) break;
      if (isSign('<')) open += 1;
      if (isSign('>')) open -= 1;
      if (isOpen()) pass();
      else place.at += 1;
    } while (open > 0);
    if (open === 0 && isSign('(')) return true;
    place.at = from;
    return false;
  };
  /** Goes on to one of these signs, outside of brackets, or to the end of what is said here. */
  const passTo = (isThere: () => boolean): void => {
    // oxlint-disable-next-line no-restricted-syntax -- stops at the sign
    while (!isOver() && !isThere()) {
      if (isOpen()) pass();
      else place.at += 1;
    }
  };
  const isEnd = (): boolean => now().kind === 'sign' && ENDS.has(now().text);
  /** All up to a bracket that closes, with `one` for each part between commas. */
  const listed = (close: string, one: () => void): void => {
    const { start } = now();
    place.at += 1;
    place.inside += 1;
    // oxlint-disable-next-line no-restricted-syntax -- stops at the bracket
    while (!isSign(close)) {
      if (isOver()) throw broken(`${close} is missing`, start);
      if (isSign(',')) place.at += 1;
      else {
        one();
        if (!isSign(',') && !isSign(close))
          throw isOver() ? broken(`${close} is missing`, start) : broken('a comma is missing');
      }
    }
    place.inside -= 1;
    place.at += 1;
  };
  return {
    tokens,
    place,
    now,
    isSign,
    isOver,
    isOpen,
    isEnd,
    broken,
    take,
    pass,
    passTypes,
    passTo,
    listed,
  };
}
