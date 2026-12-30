/** What a file of TypeScript says, as far as a schema needs it: what each name stands for. Nothing of it is ever run. */
import { DiagramError } from '../file/error';
import { cursorOf } from './cursor';
import type { Entry, Node, Saying, Step } from './nodes';
import { partedAt } from './tokens';

const SPREAD = '...';
/** Deeper than that, no schema is. */
const DEEPEST = 100;

function parserOf(text: string, depth = 0) {
  if (depth > DEEPEST) throw new DiagramError('it goes too deep');
  const { tokens, place, now, ...cursor } = cursorOf(text);
  const { isSign, isOver, isOpen, isEnd, broken, take, pass, passTypes, passTo, listed } = cursor;
  let deep = depth;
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
      place.at += 1;
      return [now(-1).text];
    }
    const from = place.at;
    pass();
    return tokens.slice(from + 1, place.at - 1).flatMap(({ kind, text: name }, i, all) => {
      const before = all[i - 1]?.text ?? '';
      return kind === 'name' && ['', ',', '{', '('].includes(before) ? [name] : [];
    });
  };
  /** Whether the brackets that open here are those of a function, `(t): Type => …`. */
  const isFunction = (): boolean => {
    const from = place.at;
    pass();
    const isTyped = isSign(':');
    if (isTyped) passTo(() => isSign('=>') || isEnd());
    const found = isSign('=>');
    place.at = from;
    return found;
  };
  /** What `{ …; return x; }` gives back. */
  const block = (): Node | undefined => {
    const from = place.at;
    pass();
    const end = place.at;
    place.at = from + 1;
    passTo(() => (now().kind === 'name' && now().text === 'return') || place.at >= end - 1);
    if (place.at >= end - 1) {
      place.at = end;
      return undefined;
    }
    place.at += 1;
    const result = value();
    place.at = end;
    return result;
  };
  const arrow = (): Saying => {
    if (now().text === 'async') place.at += 1;
    const names = params();
    passTo(() => isSign('=>'));
    take('=>');
    return { kind: 'function', params: names, result: isSign('{') ? block() : value() };
  };

  const entry = (): Entry => {
    const { note, noteAt, start } = now();
    const noted = note === undefined || noteAt === undefined ? {} : { note, noteAt };
    const made = (key: string, own: Node): Entry => ({
      key,
      value: own,
      ...noted,
      start,
      end: now(-1).end,
    });
    if (isSign(SPREAD)) {
      place.at += 1;
      return made(SPREAD, value());
    }
    // `get`, `async` and the like stand before the name of a method
    if (now().kind === 'name' && ['name', 'text'].includes(now(1).kind)) place.at += 1;
    const { kind, text: name } = now();
    const isNamed = kind === 'name' || kind === 'text' || kind === 'number';
    if (!isNamed && !isSign('[')) throw broken('a name is missing');
    const [first] = isNamed ? [] : list();
    const key = isNamed ? name : first?.kind === 'text' ? first.text : '';
    if (isNamed) place.at += 1;
    if (isSign('<')) passTypes();
    if (isSign('(')) return made(key, spanned(method));
    if (isNamed && !isSign(':')) {
      const span = { start, end: now(-1).end };
      return made(key, { kind: 'chain', steps: [{ name, ...span }], ...span });
    }
    take(':');
    return made(key, value());
  };
  const method = (): Saying => {
    const names = params();
    passTo(() => isSign('{'));
    return { kind: 'function', params: names, result: isSign('{') ? block() : undefined };
  };
  const list = (): Node[] => {
    const items: Node[] = [];
    listed(']', () => {
      if (isSign(SPREAD)) place.at += 1;
      items.push(value());
    });
    return items;
  };
  const template = (tag: string): Saying => {
    const { parts, holes } = partedAt(now().text);
    place.at += 1;
    return {
      kind: 'template',
      tag,
      parts,
      values: holes.map((one) => parserOf(one, deep + 1).first()),
    };
  };
  /** A name with all that is called on it. */
  const chain = (): Saying => {
    const steps: Step[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- reads on while there is one more step
    do {
      if (now().kind !== 'name') throw broken('a name is missing');
      const { text: name, start } = now();
      place.at += 1;
      if (now().kind === 'template') return template(name);
      if (isSign('<')) passTypes();
      const open = isSign('(') ? now().start : undefined;
      const called = open === undefined ? undefined : args();
      if (isSign('!') && !isSign('=', 1)) place.at += 1;
      steps.push({ name, args: called, open, start, end: now(-1).end });
      // `list[0]` stands for something that is not known here
      if (isSign('[') && !now().isFirst) {
        const from = now().start;
        pass();
        steps.push({ name: '', start: from, end: now(-1).end });
      }
      if (!isSign('.') && !isSign('?.')) break;
      place.at += 1;
    } while (!isOver());
    return { kind: 'chain', steps };
  };
  const single = (): Saying | Node => {
    const { kind, text: said } = now();
    if (kind === 'text' || kind === 'number') {
      place.at += 1;
      return { kind, text: kind === 'number' ? said.replaceAll('_', '').replace(/n$/u, '') : said };
    }
    if (kind === 'template') return template('');
    if (kind === 'name' && (isSign('=>', 1) || (said === 'async' && isSign('(', 1))))
      return arrow();
    if (kind === 'name' && said !== 'new' && said !== 'function') return chain();
    if (isSign('-') && now(1).kind === 'number') {
      place.at += 1;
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
      place.at += 1;
      const inner = value();
      take(')');
      return inner;
    }
    return { kind: 'other', text: '' };
  };
  /** What is read, with the place where it stands. In brackets it is what is in them. */
  function spanned(read: () => Saying | Node): Node {
    const { start } = now();
    const found = read();
    return 'start' in found ? found : { ...found, start, end: now(-1).end };
  }
  /** What stands here, up to the next comma or the end of the statement. */
  function value(): Node {
    if (deep > DEEPEST) throw broken('it goes too deep');
    deep += 1;
    const { start } = now();
    const node = spanned(single);
    deep -= 1;
    const isDone = (): boolean =>
      isEnd() || isOver() || (place.inside === 0 && now().isFirst && now().kind === 'name');
    if (isDone()) return node;
    // The name of a type says nothing of what it is
    const isTyped = now().text === 'as' || now().text === 'satisfies';
    passTo(isDone);
    const { end } = now(-1);
    return isTyped ? node : { kind: 'other', text: text.slice(start, end), start, end };
  }
  /** What a name at the outside stands for. All but a table may be written in ways that are not known here. */
  const told = (): Node => {
    const from = place.at;
    try {
      return value();
    } catch (error) {
      [place.at, place.inside, deep] = [from, 0, depth];
      passTo(
        () => isSign(';') || (now().isFirst && /^(?:const|export|let|var)$/u.test(now().text)),
      );
      const span = { start: tokens[from]?.start ?? 0, end: now().start };
      const said = text.slice(span.start, span.end);
      if (/table\s*\(/iu.test(said)) throw error;
      return { kind: 'other', text: said, ...span };
    }
  };
  return {
    first: value,
    /** What each name at the outside of the file stands for. */
    names(): Entry[] {
      const all: Entry[] = [];
      let begun = now();
      // oxlint-disable-next-line no-restricted-syntax -- goes from one statement to the next
      while (!isOver()) {
        const { kind, text: word } = now();
        if (now().isFirst || isSign(';', -1)) begun = now();
        if (kind === 'name' && ['const', 'let', 'var'].includes(word) && now(1).kind === 'name') {
          const key = now(1).text;
          place.at += 2;
          if (isSign(':')) passTo(() => isSign('=') || isSign(';'));
          if (isSign('=')) {
            place.at += 1;
            const said = told();
            const { start, note, noteAt } = begun;
            const noted = note === undefined || noteAt === undefined ? {} : { note, noteAt };
            const end = isSign(';') ? now().end : now(-1).end;
            all.push({ key, value: said, ...noted, start, end });
          }
        } else if (isOpen()) pass();
        else place.at += 1;
      }
      return all;
    },
  };
}
/** What the file says by its names, in their order. Throws a `DiagramError` with the line where it breaks off. */
export const namesIn = (text: string): readonly Entry[] => parserOf(text).names();
