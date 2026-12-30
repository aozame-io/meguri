/** Sequence diagrams of PlantUML: `Alice -> Bob: Hello`. */
import { readLines } from '../written/lines';
import type { Message, Script, Step } from '../written/script';
import { cast, FIGURES } from '../written/sequence';
import { numbering } from './numbers';
import { colorIn, lineLookIn, PASSED, saidIn } from './text';

const NAME = String.raw`(?:"[^"]*"|[\p{L}\p{N}_.@$]+)`;
const KINDS = 'participant|actor|boundary|control|entity|database|collections|queue';
const ARROW = String.raw`(?<left>[ox]?(?:<<|<|\\\\|\\|\/\/|\/)|[ox](?=-))?(?<line>-+)(?:\[(?<style>[^\]]*)\])?(?<rest>-*)(?<right>(?:>>|>|\\\\|\\|\/\/|\/)[ox]?|[ox](?![\p{L}\p{N}_]))?`;
const MESSAGE = new RegExp(
  String.raw`^(?:& ?)?(?:\{\w+\} ?)?(?:(?<from>${NAME}|\[|\?)(?: as (?<fromAs>${NAME}))?)? ?${ARROW} ?(?:\(\d+\) ?)?(?:(?<to>${NAME}|\]|\?)(?: as (?<toAs>${NAME}))?)? ?(?<marks>(?: ?(?:\+\+|--|\*\*|!!))*)(?: ?#\w+)?(?: ?: ?(?<text>.*))?$`,
  'u',
);
const PLAYER = new RegExp(
  String.raw`^(?<creates>create )?(?:(?<kind>${KINDS}) )?(?<name>${NAME})(?: as (?<alias>${NAME}))?(?: ?<<(?<sign>.*?)>>)?(?: order (?<order>-?\d+))?(?: ?<<(?<later>.*?)>>)?(?: ?#\S+)?$`,
  'iu',
);
/** Where a message comes from that nobody in the diagram sent, and where one goes. */
const [OUT_LEFT, OUT_RIGHT] = ['[', ']'];
const bare = (name: string): string => name.replaceAll('"', '');

const namesIn = (list: string): string[] => list.split(',').map((name) => bare(name.trim()));

function headOf(sign: string | undefined): string {
  if (sign === undefined) return 'none';
  if (sign.includes('x')) return 'cross';
  if (sign.includes('o')) return 'oval';
  return sign === '>' || sign === '<' ? 'block' : 'open';
}

/** Who works, and for whom, so that a `return` knows where it goes. */
function shifts() {
  const working: { id: string; by: string | undefined }[] = [];
  return {
    begin: (id: string, by: string | undefined): void => {
      working.push({ id, by });
    },
    end(id: string): void {
      const at = working.findLastIndex((one) => one.id === id);
      if (at !== -1) working.splice(at, 1);
    },
    last: () => working.at(-1),
  };
}

export function readSequence(text: string): Script {
  const { add, openCompany, closeCompany, all } = cast();
  const numbers = numbering();
  const working = shifts();
  const orders = new Map<string, number>();
  const steps: Step[] = [];
  /** Those that go over everybody, whoever is still to come. */
  const across: number[] = [];
  let depth = 0;
  /** Each message begins work, and each answer ends it. */
  let isAuto = false;

  const lastSent = (id?: string): number =>
    steps.findLastIndex(
      (step) => step.kind === 'message' && (id === undefined || step.from === id || step.to === id),
    );
  const send = (message: Message): void => {
    [message.from, message.to].forEach((id) => {
      add(id, id === OUT_LEFT || id === OUT_RIGHT ? { label: '', isOutside: true } : {});
    });
    steps.push(message);
    if (message.ends) working.end(message.from);
    if (message.begins) working.begin(message.to, message.from);
  };
  /** A player of a message, which can get a short name there: `"The shop" as S`. */
  const known = (name: string, alias: string | undefined): string => {
    if (alias !== undefined) add(bare(alias), { label: saidIn(bare(name)) });
    return bare(alias ?? name);
  };
  const numbered = (label: string): Pick<Message, 'label' | 'number'> => {
    const number = numbers.next();
    return number !== undefined && numbers.isFormed()
      ? { label: `${number} ${label}`.trim(), number: undefined }
      : { label, number };
  };
  const noteOf = (of: readonly string[], side: 'left' | 'right' | 'over', label: string): void => {
    of.forEach((id) => {
      add(id);
    });
    steps.push({ kind: 'note', side, of, label: saidIn(label) });
  };
  const noteAcross = (label: string): void => {
    across.push(steps.length);
    steps.push({ kind: 'note', side: 'over', of: [], label: saidIn(label) });
  };

  readLines(text, [
    [
      MESSAGE,
      ({
        from = '[',
        to = ']',
        left,
        right,
        line = '',
        rest = '',
        style,
        marks = '',
        text: said = '',
        fromAs,
        toAs,
      }) => {
        if (left === undefined && right === undefined) return false;
        const isTurned = right === undefined;
        const ends = [known(from, fromAs), known(to, toAs)].map((id, i) =>
          id === '?' ? (i === 0 ? OUT_LEFT : OUT_RIGHT) : id,
        );
        const [a = '', b = ''] = isTurned ? ends.toReversed() : ends;
        const [start, end] = isTurned ? [right, left] : [left, right];
        const isDashed = (line + rest).length > 1;
        if (marks.includes('**')) steps.push({ kind: 'comes', id: b });
        if (marks.includes('!!')) steps.push({ kind: 'goes', id: b });
        send({
          kind: 'message',
          from: a,
          to: b,
          ...numbered(saidIn(said)),
          start: headOf(start),
          end: headOf(end),
          isDashed,
          stroke: lineLookIn(style).stroke,
          begins: marks.includes('++') || (isAuto && !isDashed),
          ends: marks.includes('--') || (isAuto && isDashed),
        });
        return true;
      },
    ],
    [
      PLAYER,
      ({ creates, kind, name = '', alias, order, later, sign = later }) => {
        if (creates === undefined && kind === undefined) return false;
        // Either of them can be the longer one: `"Long name" as L` and `L as "Long name"`
        const isTurned = alias?.startsWith('"') === true;
        const id = bare(isTurned ? name : (alias ?? name));
        add(id, {
          label: [
            ...(sign === undefined ? [] : [`«${saidIn(sign.replace(/^\([^)]*\) ?/u, ''))}»`]),
            saidIn(isTurned ? alias : name),
          ].join('\n'),
          figure: FIGURES[kind?.toLowerCase() ?? ''],
        });
        if (order !== undefined) orders.set(id, Number(order));
        if (creates !== undefined) steps.push({ kind: 'comes', id });
        return true;
      },
    ],
    [
      /^return\b ?(?<said>.*)$/iu,
      ({ said = '' }) => {
        const last = working.last();
        if (last === undefined) return null;
        const to = last.by ?? last.id;
        const looks = { start: 'none', end: 'block', isDashed: true, begins: false, ends: true };
        send({ kind: 'message', from: last.id, to, ...numbered(saidIn(said)), ...looks });
        return true;
      },
    ],
    [
      /^(?<word>activate|deactivate) (?<id>"[^"]*"|\S+)(?: #\S+)?$/iu,
      ({ word = '', id: name = '' }) => {
        const id = bare(name);
        add(id);
        const begins = word.toLowerCase() === 'activate';
        const last = steps[lastSent()];
        if (begins) working.begin(id, last?.kind === 'message' && last.to === id ? last.from : id);
        else working.end(id);
        steps.push({ kind: 'work', id, begins });
      },
    ],
    [
      /^destroy (?<id>.+)$/iu,
      ({ id = '' }) => {
        // It goes with the message before it
        const at = lastSent(bare(id));
        if (at === -1) return null;
        across.forEach((one, i) => {
          if (one >= at) across[i] = one + 1;
        });
        steps.splice(at, 0, { kind: 'goes', id: bare(id) });
        working.end(bare(id));
        return true;
      },
    ],
    [
      /^(?:\/ ?)?[hr]?note (?<side>left|right|over|across)(?: of)?(?: (?<of>(?!#)[^:#]+?))?(?: ?#\S+)? ?: ?(?<said>.*)$/iu,
      ({ side = '', of, said = '' }) => {
        const where = side.toLowerCase();
        if (where === 'across') {
          noteAcross(said);
          return true;
        }
        const last = steps[lastSent()];
        const near = last?.kind === 'message' ? [last.from, last.to] : [];
        const names = of === undefined ? near : namesIn(of);
        if (names.length === 0) return null;
        noteOf(names, where === 'left' || where === 'right' ? where : 'over', said);
        return true;
      },
    ],
    [
      /^ref over (?<of>[^:]+?) ?: ?(?<said>.*)$/iu,
      ({ of = '', said = '' }) => noteOf(namesIn(of), 'over', String.raw`ref\n${said}`),
    ],
    // How long it takes from one message to another
    [/^\{\w+\} ?<-+> ?\{\w+\} ?: ?(?<said>.*)$/u, ({ said = '' }) => noteAcross(said)],
    [/^==+ ?(?<said>.*?) ?==+$/u, ({ said = '' }) => noteAcross(said)],
    [/^\.\.\. ?(?<said>.+?) ?\.\.\.$/u, ({ said = '' }) => noteAcross(said)],
    [/^(?:\.\.\.|\|\|\||\|\|\d+\|\||@\S+)$/u, () => undefined],
    [
      /^autoactivate (?<word>on|off)$/iu,
      ({ word = '' }) => {
        isAuto = word.toLowerCase() === 'on';
      },
    ],
    [/^autonumber\b ?(?<what>.*)$/iu, ({ what = '' }) => numbers.set(what)],
    [
      /^box\b ?(?<said>"[^"]*"|[^#]*?)? ?(?<color>#\S+)?$/iu,
      ({ said = '', color }) =>
        openCompany(saidIn(said), color === undefined ? undefined : colorIn(color)),
    ],
    [/^end ?box$/iu, () => (closeCompany() ? true : null)],
    [
      /^(?<word>alt|opt|loop|par2?|break|critical|group|partition)\b(?:#\S+)*(?: (?<said>[^{]*))?$/iu,
      ({ word = '', said = '' }) => {
        depth += 1;
        const name = word.toLowerCase().replace('2', '');
        const [, title, second] = /^(.*?)(?: ?\[(.*)\])?$/u.exec(said) ?? [];
        const isOwn =
          (name === 'group' || name === 'partition') && title !== undefined && title !== '';
        const label = isOwn ? (second ?? '') : said.replace(/^#\S+ ?/u, '');
        steps.push({ kind: 'open', word: isOwn ? saidIn(title) : name, label: saidIn(label) });
      },
    ],
    [
      /^(?:else|also)\b(?: ?#\S+)? ?(?<said>.*)$/iu,
      ({ said = '' }) => (depth === 0 ? null : steps.push({ kind: 'part', label: saidIn(said) })),
    ],
    [
      /^end\b(?: (?:alt|opt|loop|par|break|critical|group|partition))?$/iu,
      () => {
        if (depth === 0) return null;
        depth -= 1;
        return steps.push({ kind: 'close' });
      },
    ],
    [PASSED, () => undefined],
  ]);
  // What is still open ends with the text
  steps.push(...Array.from({ length: depth }, () => ({ kind: 'close' as const })));
  const { players, companies } = all();
  const placeOf = (id: string): number => {
    if (id === OUT_LEFT) return -Infinity;
    return id === OUT_RIGHT ? Infinity : (orders.get(id) ?? 0);
  };
  const sorted = players.toSorted((a, b) => {
    const [first, second] = [placeOf(a.id), placeOf(b.id)];
    return first === second ? 0 : first - second;
  });
  const seen = sorted.filter(({ isOutside }) => isOutside !== true).map(({ id }) => id);
  const ends = [seen.at(0), seen.at(-1)].flatMap((id) => id ?? []);
  const whole = steps.flatMap((step, i): Step[] => {
    if (step.kind !== 'note' || !across.includes(i)) return [step];
    return ends.length === 0 ? [] : [{ ...step, of: ends }];
  });
  return { players: sorted, companies, steps: whole };
}
