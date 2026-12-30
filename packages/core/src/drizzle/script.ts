/** What a file of TypeScript says, as far as a schema needs it: what each name stands for. Nothing of it is ever run. */
import { DiagramError, tooLarge } from '../file/error';
import { MOST } from '../outside';
import type { Entry, Node, Step } from './nodes';
import { lineAt, partedAt, tokensIn, type Token } from './tokens';

const OPEN = new Set(['(', '[', '{']);
const CLOSE: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };
const ENDS = new Set([',', ')', ']', '}', ';']);
const SPREAD = '...';
/** Deeper than that, no schema is. */
const DEEPEST = 100;

function parserOf(text: string, depth = 0) {
  if (depth > DEEPEST) throw new DiagramError('it goes too deep');
  const tokens = tokensIn(text);
  if (tokens.length > MOST.list) throw tooLarge('the text is too long');
  const last = tokens.at(-1) ?? { kind: 'end', text: '', start: 0, end: 0, isFirst: true };
  let at = 0;
  let deep = depth;
  /** In how many brackets it reads. There a new line ends nothing. */
  let inside = 0;
  const now = (ahead = 0): Token => tokens[at + ahead] ?? last;
  const isSign = (sign: string, ahead = 0): boolean =>
    now(ahead).kind === 'sign' && now(ahead).text === sign;
  const isOver = (): boolean => now().kind === 'end';
  const broken = (what: string, where = now().start): DiagramError =>
    new DiagramError(what, { line: lineAt(text, where) });
  const take = (sign: string): void => {
    if (!isSign(sign)) throw broken(`there is no ${sign}`);
    at += 1;
  };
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
      at += 1;
    } while (open.length > 0);
  };
  /** Goes past `<…>` of types when that is what stands here, and says so. */
  const passTypes = (): boolean => {
    const from = at;
    let open = 0;
    // oxlint-disable-next-line no-restricted-syntax -- stops at the sign that closes the first one
    do {
      if (isOver() || isSign(';')) break;
      if (isSign('<')) open += 1;
      if (isSign('>')) open -= 1;
      if (now().kind === 'sign' && OPEN.has(now().text)) pass();
      else at += 1;
    } while (open > 0);
    if (open === 0 && isSign('(')) return true;
    at = from;
    return false;
  };
  /** Goes on to one of these signs, outside of brackets, or to the end of what is said here. */
  const passTo = (isThere: () => boolean): void => {
    // oxlint-disable-next-line no-restricted-syntax -- stops at the sign
    while (!isOver() && !isThere()) {
      if (now().kind === 'sign' && OPEN.has(now().text)) pass();
      else at += 1;
    }
  };
  const isEnd = (): boolean => now().kind === 'sign' && ENDS.has(now().text);
  /** All up to a bracket that closes, with `one` for each part between commas. */
  const listed = (close: string, one: () => void): void => {
    const { start } = now();
    at += 1;
    inside += 1;
    // oxlint-disable-next-line no-restricted-syntax -- stops at the bracket
    while (!isSign(close)) {
      if (isOver()) throw broken(`${close} is missing`, start);
      if (isSign(',')) at += 1;
      else {
        one();
        if (!isSign(',') && !isSign(close))
          throw isOver() ? broken(`${close} is missing`, start) : broken('a comma is missing');
      }
    }
    inside -= 1;
    at += 1;
  };
  const args = (): Node[] => {
    const all: Node[] = [];
    listed(')', () => {
      all.push(value());
    });
    return all;
  };

  /** `(t)`, `t` or `({ one, many })`, from its first token. */
  const params = (): string[] => {
    if (now().kind === 'name') {
      at += 1;
      return [now(-1).text];
    }
    const from = at;
    pass();
    return tokens.slice(from + 1, at - 1).flatMap(({ kind, text: name }, i, all) => {
      const before = all[i - 1]?.text ?? '';
      return kind === 'name' && ['', ',', '{', '('].includes(before) ? [name] : [];
    });
  };
  /** Whether the brackets that open here are those of a function, `(t): Type => …`. */
  const isFunction = (): boolean => {
    const from = at;
    pass();
    const isTyped = isSign(':');
    if (isTyped) passTo(() => isSign('=>') || isEnd());
    const found = isSign('=>');
    at = from;
    return found;
  };
  /** What `{ …; return x; }` gives back. */
  const block = (): Node | undefined => {
    const from = at;
    pass();
    const end = at;
    at = from + 1;
    passTo(() => (now().kind === 'name' && now().text === 'return') || at >= end - 1);
    if (at >= end - 1) {
      at = end;
      return undefined;
    }
    at += 1;
    const result = value();
    at = end;
    return result;
  };
  const arrow = (): Node => {
    if (now().text === 'async') at += 1;
    const names = params();
    passTo(() => isSign('=>'));
    take('=>');
    return { kind: 'function', params: names, result: isSign('{') ? block() : value() };
  };

  const entry = (): Entry => {
    const { note } = now();
    const noted = note === undefined ? {} : { note };
    if (isSign(SPREAD)) {
      at += 1;
      return { key: SPREAD, value: value() };
    }
    // `get`, `async` and the like stand before the name of a method
    if (now().kind === 'name' && ['name', 'text'].includes(now(1).kind)) at += 1;
    const { kind, text: name } = now();
    const isNamed = kind === 'name' || kind === 'text' || kind === 'number';
    if (!isNamed && !isSign('[')) throw broken('a name is missing');
    const [first] = isNamed ? [] : list();
    const key = isNamed ? name : first?.kind === 'text' ? first.text : '';
    if (isNamed) at += 1;
    if (isSign('<')) passTypes();
    if (isSign('(')) return { key, value: method(), ...noted };
    if (isNamed && !isSign(':'))
      return { key, value: { kind: 'chain', steps: [{ name }] }, ...noted };
    take(':');
    return { key, value: value(), ...noted };
  };
  const method = (): Node => {
    const names = params();
    passTo(() => isSign('{'));
    return { kind: 'function', params: names, result: isSign('{') ? block() : undefined };
  };
  const list = (): Node[] => {
    const items: Node[] = [];
    listed(']', () => {
      if (isSign(SPREAD)) at += 1;
      items.push(value());
    });
    return items;
  };
  const template = (tag: string): Node => {
    const { parts, holes } = partedAt(now().text);
    at += 1;
    return {
      kind: 'template',
      tag,
      parts,
      values: holes.map((one) => parserOf(one, deep + 1).first()),
    };
  };
  /** A name with all that is called on it. */
  const chain = (): Node => {
    const steps: Step[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- reads on while there is one more step
    do {
      if (now().kind !== 'name') throw broken('a name is missing');
      const { text: name } = now();
      at += 1;
      if (now().kind === 'template') return template(name);
      if (isSign('<')) passTypes();
      steps.push(isSign('(') ? { name, args: args() } : { name });
      if (isSign('!') && !isSign('=', 1)) at += 1;
      // `list[0]` stands for something that is not known here
      if (isSign('[') && !now().isFirst) {
        pass();
        steps.push({ name: '' });
      }
      if (!isSign('.') && !isSign('?.')) break;
      at += 1;
    } while (!isOver());
    return { kind: 'chain', steps };
  };
  const single = (): Node => {
    const { kind, text: said } = now();
    if (kind === 'text' || kind === 'number') {
      at += 1;
      return { kind, text: kind === 'number' ? said.replaceAll('_', '').replace(/n$/u, '') : said };
    }
    if (kind === 'template') return template('');
    if (kind === 'name' && (isSign('=>', 1) || (said === 'async' && isSign('(', 1))))
      return arrow();
    if (kind === 'name' && said !== 'new' && said !== 'function') return chain();
    if (isSign('-') && now(1).kind === 'number') {
      at += 1;
      const inner = single();
      return { kind: 'number', text: inner.kind === 'number' ? `-${inner.text}` : '' };
    }
    if (isSign('[')) return { kind: 'list', items: list() };
    if (isSign('{')) {
      const entries: Entry[] = [];
      listed('}', () => {
        entries.push(entry());
      });
      return { kind: 'record', entries };
    }
    if (isSign('(')) {
      if (isFunction()) return arrow();
      at += 1;
      const inner = value();
      take(')');
      return inner;
    }
    return { kind: 'other', text: '' };
  };
  /** What stands here, up to the next comma or the end of the statement. */
  function value(): Node {
    if (deep > DEEPEST) throw broken('it goes too deep');
    deep += 1;
    const { start } = now();
    const node = single();
    deep -= 1;
    const isDone = (): boolean =>
      isEnd() || isOver() || (inside === 0 && now().isFirst && now().kind === 'name');
    if (isDone()) return node;
    // The name of a type says nothing of what it is
    const isTyped = now().text === 'as' || now().text === 'satisfies';
    passTo(isDone);
    return isTyped ? node : { kind: 'other', text: text.slice(start, now(-1).end) };
  }
  /** What a name at the outside stands for. All but a table may be written in ways that are not known here. */
  const told = (): Node => {
    const from = at;
    try {
      return value();
    } catch (error) {
      [at, inside, deep] = [from, 0, depth];
      passTo(
        () => isSign(';') || (now().isFirst && /^(?:const|export|let|var)$/u.test(now().text)),
      );
      const said = text.slice(tokens[from]?.start, now().start);
      if (/table\s*\(/iu.test(said)) throw error;
      return { kind: 'other', text: said };
    }
  };
  return {
    first: value,
    /** What each name at the outside of the file stands for. */
    names(): Entry[] {
      const all: Entry[] = [];
      let note: string | undefined;
      // oxlint-disable-next-line no-restricted-syntax -- goes from one statement to the next
      while (!isOver()) {
        const { kind, text: word, note: said } = now();
        if (now().isFirst) note = said;
        if (kind === 'name' && ['const', 'let', 'var'].includes(word) && now(1).kind === 'name') {
          const key = now(1).text;
          at += 2;
          if (isSign(':')) passTo(() => isSign('=') || isSign(';'));
          if (isSign('=')) {
            at += 1;
            all.push({ key, value: told(), ...(note === undefined ? {} : { note }) });
          }
        } else if (kind === 'sign' && OPEN.has(word)) pass();
        else at += 1;
      }
      return all;
    },
  };
}
/** What the file says by its names, in their order. Throws a `DiagramError` with the line where it breaks off. */
export const namesIn = (text: string): readonly Entry[] => parserOf(text).names();
