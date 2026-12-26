/** Writes the text of a sequence diagram anew after its drawing was changed. What still holds stays as somebody wrote it. */
import { indentIn, joinedPieces, newlineOf, type Piece } from './pieces';
import type { Score } from './score';
import { statementsOf } from './scoreLines';
import { namedIn, type Part } from './scoreOrder';
import { partsOf } from './scoreParts';
import { companyText, isPlayerName, playerText } from './scoreWords';
import type { Player, Script, Step } from './script';
import { readSequence } from './sequence';

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export type Rescored = {
  readonly text: string;
  /** What each thing is in the new text, by its key in the `Score`. */
  readonly marks: ReadonlyMap<string, string>;
};

/** Those whose name was what is written on them have another name now, if that can be one. */
function namesFor(was: Score, now: Score): Map<string, string> {
  const taken = new Set([...was.players, ...now.players].map(({ id }) => id));
  const labels = new Map(was.players.map(({ id, label }) => [id, label]));
  return new Map(
    now.players.flatMap(({ id, label }): [string, string][] => {
      if (labels.get(id) !== id || label === id || taken.has(label) || !isPlayerName(label))
        return [];
      taken.add(label);
      return [[id, label]];
    }),
  );
}
/** Each thing that happens in a text, for comparing. */
const happenings = (steps: readonly Step[]): string[] =>
  steps.flatMap((step) => {
    if (step.kind !== 'message')
      return [JSON.stringify(Object.entries(step).toSorted(([a], [b]) => (a < b ? -1 : 1)))];
    const { from, to, label, start, end, isDashed, begins, ends } = step;
    const own = [from, to, label, start, end, isDashed].map(String).join('|');
    return [
      own,
      ...(begins ? happenings([{ kind: 'work', id: to, begins: true }]) : []),
      ...(ends ? happenings([{ kind: 'work', id: from, begins: false }]) : []),
    ];
  });

function textOf(
  parts: readonly Part[],
  { head, rest }: { head: string; rest: string },
  newline: string,
): string {
  const base = indentIn(
    parts.flatMap(({ gap }) => (gap === undefined ? [] : [{ gap }])),
    '  ',
  );
  const words: string[] = [];
  const pieces = parts.map(({ gap, raw, cues, stands, isMoved = false }): Piece => {
    const step = cues[0]?.step;
    const isBack = step?.kind === 'part' || step?.kind === 'close';
    const depth = Math.max(0, words.length - (isBack ? 1 : 0));
    const text = typeof raw === 'function' ? raw(words.at(-1) ?? '') : raw;
    if (step?.kind === 'open') words.push(step.word);
    if (step?.kind === 'close') words.pop();
    const inside = stands !== undefined && gap === undefined && stands.startsWith(' ') ? '  ' : '';
    const indent = `${base}${'  '.repeat(depth)}${inside}`;
    if (gap === undefined) return { gap: `${newline}${indent}`, raw: text };
    return { gap: isMoved ? gap.replace(/[^\S\n]*$/u, indent) : gap, raw: text };
  });
  return joinedPieces(head, pieces, rest);
}

const saying = (all: readonly Player[]): string[] =>
  all.map(({ id, label, figure }) => JSON.stringify([id, label, figure ?? '']));
/** Whether a text says all that the parts do, and names the players in their order. */
function isTold(
  text: string,
  parts: readonly Part[],
  now: Score,
  nameOf: (id: string) => string,
): boolean {
  const read = readSequence(text);
  const steps = parts.flatMap(({ cues }) =>
    cues.flatMap(({ step }, i) => (i > 0 && cues[0]?.step.kind === 'message' ? [] : [step])),
  );
  const late = new Set(steps.flatMap((step) => (step.kind === 'comes' ? [step.id] : [])));
  const players = now.players.map((one) => ({ ...one, id: nameOf(one.id) }));
  const early = (all: Script['players']): Player[] => all.filter(({ id }) => !late.has(id));
  const companies = read.companies.filter(({ players: inside }) => inside.length > 0);
  return (
    isSame(saying(early(read.players)), saying(early(players))) &&
    isSame(saying(read.players).toSorted(), saying(players).toSorted()) &&
    isSame(happenings(read.steps), happenings(steps)) &&
    companies.length === now.companies.filter(({ players: inside }) => inside.length > 0).length
  );
}

/** What each thing of the page is in the new text. */
function marksOf(
  parts: readonly Part[],
  now: Score,
  nameOf: (id: string) => string,
): Map<string, string> {
  const marks = new Map(now.players.map(({ id }) => [`player ${id}`, `player ${nameOf(id)}`]));
  const counts = { message: 0, note: 0, bar: 0, frame: 0, company: 0 };
  const count = (kind: keyof typeof counts): string => {
    counts[kind] += 1;
    return `${kind} ${String(counts[kind] - 1)}`;
  };
  const open: { mark: string; parts: number }[] = [];
  parts.forEach(({ cues, stands, raw }) => {
    if (stands?.startsWith('company ') === true && raw !== undefined)
      marks.set(stands, count('company'));
    cues.forEach(({ key, step }) => {
      if (step.kind === 'message' || step.kind === 'note') marks.set(key, count(step.kind));
      else if (step.kind === 'work' && step.begins)
        marks.set(key.replace(/ begins$/u, ''), count('bar'));
      else if (step.kind === 'open') {
        open.push({ mark: count('frame'), parts: 0 });
        marks.set(key, open.at(-1)?.mark ?? '');
      } else if (step.kind === 'close') open.pop();
      else if (step.kind === 'part') {
        const frame = open.at(-1);
        if (frame === undefined) return;
        frame.parts += 1;
        marks.set(key, `rule ${String(frame.parts)} of ${frame.mark.slice(6)}`);
      }
    });
  });
  return marks;
}

const standing = (raw: Part['raw'], stands: string): Part => ({
  gap: undefined,
  raw,
  y: 0,
  cues: [],
  stands,
});
/** The parts with all who take part named at the beginning, from the left to the right. */
function withStands(parts: readonly Part[], now: Score, nameOf: (id: string) => string): Part[] {
  const late = new Set(
    parts.flatMap(({ cues }) =>
      cues.flatMap(({ step }) => (step.kind === 'comes' ? [step.id] : [])),
    ),
  );
  const own = new Map(
    parts.flatMap(({ stands, raw }) =>
      stands === undefined || raw === undefined ? [] : [[stands, raw] as const],
    ),
  );
  const at = Math.max(
    0,
    parts.findIndex(({ stands, cues }) => stands !== undefined || cues.length > 0),
  );
  const told = new Set<string>();
  const stands = now.players.flatMap(({ id, ...player }): Part[] => {
    const name = nameOf(id);
    if (told.has(id) || late.has(name)) return [];
    const company = now.companies.find(({ players }) => players.includes(id));
    const textFor = (one: Player): string | Part['raw'] =>
      own.get(nameOf(one.id)) ?? playerText({ ...one, id: nameOf(one.id) });
    if (company === undefined) return [standing(textFor({ id, ...player }), name)];
    const inside = now.players.filter(
      (one) => company.players.includes(one.id) && !late.has(nameOf(one.id)),
    );
    inside.forEach((one) => {
      told.add(one.id);
    });
    return [
      standing(own.get(company.key) ?? companyText(company), company.key),
      ...inside.map((one) => standing(textFor(one), ` ${nameOf(one.id)}`)),
      standing('end', ''),
    ];
  });
  const rest = parts.map((part) =>
    part.stands === undefined ? part : { ...part, raw: undefined },
  );
  return [...rest.slice(0, at), ...stands, ...rest.slice(at)];
}

/** The parts with some more who take part, each right before the first that names it, or else at the end. */
const withMissing = (parts: readonly Part[], missing: readonly Part[]): Part[] => {
  const firstOf = (id: string): number => {
    const at = parts.findIndex(({ cues }) => cues.some(({ step }) => namedIn(step).includes(id)));
    return at === -1 ? parts.length : at;
  };
  const places = new Map(missing.map((part) => [part, firstOf(part.stands ?? '')]));
  const before = (at: number): Part[] => missing.filter((part) => places.get(part) === at);
  return [...parts.flatMap((part, i) => [...before(i), part]), ...before(parts.length)];
};

/** The text of the page as it is now, or nothing where none could say all of it. */
export function rescored(text: string, was: Score, now: Score): Rescored | undefined {
  const { head, statements, rest } = statementsOf(text);
  const names = namesFor(was, now);
  const nameOf = (id: string): string => names.get(id) ?? id;
  const parts = partsOf(statements, was, now, names);
  const told = readSequence(textOf(parts, { head, rest }, '\n')).players;
  const missing = now.players.flatMap((player): Part[] => {
    const own = { ...player, id: nameOf(player.id) };
    const found = told.find(({ id }) => id === own.id);
    return found?.label === own.label && found.figure === own.figure
      ? []
      : [{ gap: undefined, raw: playerText(own), y: Infinity, cues: [], stands: own.id }];
  });
  const tries = [
    () => withMissing(parts, missing),
    () => withStands(parts, now, nameOf),
    () => [...parts, ...missing],
  ];
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first one that says it all
  for (const make of tries) {
    const next = make();
    const written = textOf(next, { head, rest }, newlineOf(text));
    if (isTold(written, next, now, nameOf))
      return { text: written, marks: marksOf(next, now, nameOf) };
  }
  return undefined;
}
