/** What a text of ZenUML tells, one step after the other. */
import { colorOf } from '../file/color';
import { bare, cannotRead, lineAt } from '../written/lines';
import type { Company, Message, Player, Step } from '../written/script';
import { FIGURES } from '../written/sequence';
import { labelOf } from '../written/words';
import { closeOf } from './lines';
import { manyOf } from './scan';
import {
  GAP,
  ASIDE,
  COMMENT,
  TITLE,
  DIVIDER,
  GROUP,
  STARTER,
  DECLARED,
  REPLY,
  ARROW,
  SENDER,
  IMPLIED,
  RETURN,
  GIVEN,
  AWAIT,
  NEW,
  TARGET,
  METHOD,
  FRAME,
  PART,
  REF,
  OPEN,
  CLOSE,
  MEMBER,
  WORDS,
} from './zenumlWords';

const nameOf = (name = ''): string => (name.startsWith('"') ? name.slice(1, -1) : name);
/** Who calls the first ones, where nobody is said to. */
const NOBODY = '_STARTER_';

type Play = {
  readonly title: string | undefined;
  readonly players: readonly Player[];
  readonly companies: readonly Company[];
  readonly steps: readonly Step[];
};
export function playIn(text: string): Play {
  const source = bare(text).replaceAll(/(?<=^(?:[^"\n]|"[^"\n]*")*)%%[^\n]*/gmu, (aside) =>
    ' '.repeat(aside.length),
  );
  const players = new Map<string, Player>();
  const companies: Company[] = [];
  const steps: Step[] = [];
  let title: string | undefined;
  let starter: string | undefined;
  let hasMessage = false;
  let at = source.search(/\S/u) + 'zenuml'.length;
  const wrong = () => {
    const from = at + (/^\s*/u.exec(source.slice(at))?.[0].length ?? 0);
    const line = lineAt(source, Math.min(from, source.trimEnd().length));
    return cannotRead(line, source.split('\n')[line - 1] ?? '');
  };
  const take = (pattern: RegExp): Readonly<Record<string, string | undefined>> | undefined => {
    pattern.lastIndex = at;
    const found = pattern.exec(source);
    if (found === null) return undefined;
    at = pattern.lastIndex;
    return found.groups ?? {};
  };
  /** What stands in brackets here, when there are any. */
  const bracketed = (): string | undefined => {
    if (source[at] !== '(') return undefined;
    const end = closeOf(source, at, ['(', ')']);
    if (end === undefined) throw wrong();
    const inner = source.slice(at + 1, end - 1);
    at = end;
    return inner.replaceAll(/\s+/gu, ' ').trim();
  };
  const player = (name: string, what: Partial<Player> = {}): string => {
    const known = players.get(name) ?? { id: name, label: name };
    players.set(name, { ...known, ...what });
    return name;
  };
  const first = (): string => {
    if (starter !== undefined) return starter;
    if (!players.has(NOBODY)) player(NOBODY, { label: '', isOutside: true });
    return NOBODY;
  };
  const send = (from: string, to: string, label: string, more: Partial<Message> = {}): void => {
    hasMessage = true;
    steps.push({
      kind: 'message',
      from,
      to,
      label,
      start: 'none',
      end: 'block',
      isDashed: false,
      begins: false,
      ends: false,
      ...more,
    });
  };
  const block = (caller: string | undefined, parent: string | undefined): boolean => {
    if (take(OPEN) === undefined) return false;
    manyOf(() => statement(caller, parent, true));
    if (take(CLOSE) === undefined) throw wrong();
    return true;
  };
  const declared = (isAnywhere: boolean, pattern = DECLARED): string | undefined => {
    const [before, found] = [at, take(pattern)];
    if (found === undefined) return undefined;
    const { form, kind, name, label, color } = found;
    const isPlain = form === undefined && kind === undefined && label === undefined;
    if (isPlain && color === undefined && !isAnywhere) {
      at = before;
      return undefined;
    }
    const called = label === undefined ? nameOf(name) : nameOf(label);
    const word = form?.toLowerCase() ?? '';
    player(nameOf(name), {
      label: kind === undefined ? called : `«${kind.trim()}»\n${called}`,
      ...(form === undefined ? {} : { figure: FIGURES[word] }),
    });
    if (word === 'starter') starter = nameOf(name);
    return nameOf(name);
  };
  /** `new A(x)`, `A.b(x)` or `b(x)`, with all that it does in brackets behind it. */
  const called = (caller: string | undefined, given: string | undefined): boolean => {
    const from = caller ?? first();
    const created = take(NEW);
    if (created !== undefined) {
      const type = nameOf(created['name']);
      const to = player(given === undefined ? type : `${given}:${type}`);
      const args = bracketed();
      steps.push({ kind: 'comes', id: to });
      send(from, to, args === undefined || args === '' ? '«create»' : `«create»\n${args}`, {
        isDashed: true,
      });
      block(to, from);
      return true;
    }
    const target = take(TARGET);
    const to = target === undefined ? from : player(nameOf(target['name']));
    const start = at;
    const parts = manyOf(() => {
      if (source[at] !== '.' && at !== start) return undefined;
      const method = take(METHOD);
      if (method === undefined) return undefined;
      const args = bracketed();
      return args === undefined ? nameOf(method['name']) : `${nameOf(method['name'])}(${args})`;
    });
    if (parts.length === 0) return false;
    send(from, to, parts.join('.'), { begins: true });
    block(to, from);
    if (given === undefined) steps.push({ kind: 'work', id: to, begins: false });
    else send(to, from, given, { isDashed: true, ends: true });
    return true;
  };
  const framed = (caller: string | undefined, parent: string | undefined): boolean => {
    const { word } = take(FRAME) ?? {};
    if (word === undefined) {
      if (source[at] !== '{') return false;
      steps.push({ kind: 'open', word: 'section', label: '' });
    } else {
      const label = bracketed() ?? '';
      steps.push({ kind: 'open', word: WORDS[word] ?? word, label });
    }
    block(caller, parent);
    if (word === 'if' || word === 'try')
      manyOf(() => {
        const part = take(PART);
        if (part === undefined) return undefined;
        const [name = '', about = ''] = [part['word'], bracketed()];
        const isPlain = name.startsWith('else') && about !== '';
        steps.push({ kind: 'part', label: isPlain ? about : `${name} ${about}`.trim() });
        block(caller, parent);
        return part;
      });
    steps.push({ kind: 'close' });
    return true;
  };
  const remarked = (label: string, of: readonly string[]): void => {
    if (label !== '') steps.push({ kind: 'note', side: 'over', of, label });
  };
  function statement(
    caller: string | undefined,
    parent: string | undefined,
    isInner: boolean,
  ): true | undefined {
    const remarks = manyOf(() => {
      const isAside = take(GAP) !== undefined || take(ASIDE) !== undefined;
      const said = take(COMMENT)?.['said'];
      return said?.trim() ?? (isAside ? '' : undefined);
    }).filter((said) => said !== '');
    if (at >= source.length || source[at] === '}') return undefined;
    const here = steps.length;
    if (!isOne(caller, parent, isInner)) throw wrong();
    const next = steps[here];
    if (remarks.length > 0 && next !== undefined) {
      const spoken = steps.slice(here).find((step) => step.kind === 'message');
      const of = spoken === undefined ? [] : [...new Set([spoken.from, spoken.to])];
      const note = { kind: 'note', side: 'over', of, label: remarks.join('\n') } as const;
      if (of.length > 0) steps.splice(here, 0, note);
    }
    return true;
  }
  function isOne(
    caller: string | undefined,
    parent: string | undefined,
    isInner: boolean,
  ): boolean {
    const named = take(TITLE);
    if (named !== undefined) {
      title = labelOf(named['said']?.trim() ?? '');
      return true;
    }
    const divided = take(DIVIDER);
    if (divided !== undefined) {
      remarked(divided['said'] ?? '', []);
      return true;
    }
    const group = take(GROUP);
    if (group !== undefined) {
      const members = manyOf(() => {
        manyOf(() => take(GAP) ?? take(COMMENT));
        return declared(true, MEMBER);
      });
      if (take(CLOSE) === undefined) throw wrong();
      const fill = colorOf(group['color'] ?? '') ?? '#eef2f7';
      companies.push({ label: nameOf(group['name']), fill, players: members });
      return true;
    }
    const begun = take(STARTER);
    if (begun !== undefined) {
      starter = player(nameOf(begun['name']?.trim()));
      return true;
    }
    const reply = take(REPLY);
    if (reply !== undefined) {
      const [from, to] = [player(nameOf(reply['from'])), player(nameOf(reply['to']))];
      send(from, to, reply['label']?.trim() ?? '', { isDashed: true });
      return true;
    }
    const back = take(RETURN);
    if (back !== undefined) {
      const from = caller ?? first();
      send(from, parent ?? from, nameOf(back['said']?.trim()), { isDashed: true });
      return true;
    }
    if (take(REF) !== undefined) {
      const parts = (bracketed() ?? '').split(',').map((part) => nameOf(part.trim()));
      const label = parts.pop() ?? '';
      remarked(
        label,
        parts.map((name) => player(name)),
      );
      return true;
    }
    if (framed(caller, parent)) return true;
    if (declared(!isInner && !hasMessage) !== undefined) return true;
    const arrow = take(ARROW);
    if (arrow !== undefined) {
      const [from, to] = [player(nameOf(arrow['from'])), player(nameOf(arrow['to']))];
      const isDashed = arrow['arrow'] === '-->';
      send(from, to, arrow['label']?.trim() ?? '', isDashed ? { isDashed } : { end: 'open' });
      return true;
    }
    const implied = take(IMPLIED);
    if (implied !== undefined) {
      const from = caller ?? first();
      send(from, player(nameOf(implied['to'])), implied['label']?.trim() ?? '', { end: 'open' });
      return true;
    }
    const given = take(GIVEN)?.['name'];
    take(AWAIT);
    const sender = take(SENDER)?.['from'];
    const from = sender === undefined ? caller : player(nameOf(sender));
    return called(from, given);
  }
  manyOf(() => statement(starter, undefined, false));
  if (at < source.trimEnd().length) throw wrong();
  // A line that divides goes over all
  const outer = [...players.values()].filter(({ isOutside }) => isOutside !== true);
  const ends = [...new Set([outer[0]?.id, outer.at(-1)?.id])].filter((id) => id !== undefined);
  const nobody = players.get(NOBODY);
  return {
    title,
    players: nobody === undefined ? outer : [nobody, ...outer],
    companies,
    steps: steps.flatMap((step) => {
      if (step.kind !== 'note' || step.of.length > 0) return [step];
      return ends.length === 0 ? [] : [{ ...step, of: ends }];
    }),
  };
}
