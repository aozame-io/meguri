/** The statements of a sequence diagram with all that was changed on the page, and what is new there. */
import type { Cue, Score } from './score';
import type { Statement, Told } from './scoreLines';
import { inOrder, type Part } from './scoreOrder';
import { companyText, playerText, stepText } from './scoreWords';
import type { Message, Step } from './script';

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const NEAR = 1;
const near = (a: number, b: number): boolean => a === b || Math.abs(a - b) <= NEAR;

function underNames(step: Step, nameOf: (id: string) => string): Step {
  if (step.kind === 'message') return { ...step, from: nameOf(step.from), to: nameOf(step.to) };
  if (step.kind === 'note') return { ...step, of: step.of.map(nameOf) };
  if (step.kind === 'work' || step.kind === 'comes' || step.kind === 'goes')
    return { ...step, id: nameOf(step.id) };
  return step;
}
/** The step of the text with all that is different on the page now. */
function changed(step: Step, was: Step, now: Step): Step {
  const [before, after] = [was, now].map((one) => new Map<string, unknown>(Object.entries(one)));
  const other = [...(after ?? [])].filter(([name, value]) => !isSame(before?.get(name), value));
  return other.length === 0 ? step : { ...step, ...Object.fromEntries(other) };
}
/** Without the number that the page has before it. */
const unnumbered = (step: Step, number: string | undefined): Step => {
  if (step.kind !== 'message' || number === undefined) return step;
  const label = step.label === number ? '' : step.label;
  return {
    ...step,
    label: label.startsWith(`${number}. `) ? label.slice(number.length + 2) : label,
  };
};

const cueIn = (all: ReadonlyMap<string, Cue> | undefined, key: string): Cue | undefined =>
  all?.get(key);
/** The statements and all that is new, in the order that they have on the page. */
export function partsOf(
  statements: readonly Statement[],
  was: Score,
  now: Score,
  names: ReadonlyMap<string, string>,
): Part[] {
  const nameOf = (id: string): string => names.get(id) ?? id;
  const [before, after] = [was, now].map(
    (score) => new Map(score.cues.map((cue) => [cue.key, cue])),
  );
  const [playersWas, playersNow] = [was, now].map(
    (score) => new Map(score.players.map((one) => [one.id, one])),
  );
  const isGone = (id: string): boolean =>
    playersWas?.has(id) === true && playersNow?.has(id) !== true;
  /** What nothing on the page stands for stays as it is, as long as its player does. */
  const isLeft = ({ key, step }: Told): boolean => {
    if (cueIn(after, key) !== undefined) return true;
    return !(before?.has(key) ?? false) && !(step.kind === 'work' && isGone(step.id));
  };
  let last = -Infinity;
  const heights = new Map<string, number>();
  const moved = new Set<string>();
  /** Where it would stand if only what was moved had another height. */
  const heightOf = (key: string): number => {
    const [old, own] = [cueIn(before, key), cueIn(after, key)];
    const y = Math.max(last, old?.y ?? last);
    last = y;
    const next = old === undefined || own === undefined || near(old.y, own.y) ? y : own.y;
    heights.set(key, next);
    if (next !== y) moved.add(key);
    return next;
  };
  const nowOf = ({ key, step }: Told): Step => {
    const [old, own] = [cueIn(before, key), cueIn(after, key)];
    const number = step.kind === 'message' ? step.number : undefined;
    const next =
      old === undefined || own === undefined
        ? step
        : changed(step, unnumbered(old.step, number), unnumbered(own.step, number));
    return underNames(next, nameOf);
  };
  const toldNow = (one: Told): Told => ({ ...one, step: nowOf(one) });
  const wordWas = ({ frame = '' }: Told): string => {
    const step = cueIn(before, frame)?.step;
    return step?.kind === 'open' ? step.word : '';
  };
  const isKnown = (key: string): boolean => before?.has(key) ?? false;

  const messageParts = (own: Statement, told: Told, others: readonly Told[], y: number): Part[] => {
    const isHere = isLeft(told);
    const step = nowOf(told);
    if (step.kind !== 'message' || told.step.kind !== 'message') return [];
    const signs = others.filter((one) => {
      const work = nowOf(one).kind === 'work' ? nowOf(one) : undefined;
      if (!isHere || !isLeft(one) || work?.kind !== 'work') return false;
      return work.id === (work.begins ? step.to : step.from) && near(heights.get(one.key) ?? y, y);
    });
    const next: Message = {
      ...step,
      begins: signs.some(({ step: sign }) => sign.kind === 'work' && sign.begins),
      ends: signs.some(({ step: sign }) => sign.kind === 'work' && !sign.begins),
    };
    const sign = next.begins ? '+' : next.ends ? '-' : '';
    const alone = others.filter((one) => isLeft(one) && !signs.includes(one));
    const cues = [{ key: told.key, step: next }, ...signs.map(toldNow)];
    const raw = isSame(next, told.step) ? own.raw : stepText(next, { sign });
    return [
      {
        gap: own.gap,
        raw: isHere ? raw : undefined,
        y,
        cues: isHere ? cues : [],
        isMoved: moved.has(told.key),
      },
      ...alone.map((one) => ({
        gap: undefined,
        raw: stepText(nowOf(one)),
        y: heights.get(one.key) ?? y,
        cues: [toldNow(one)],
      })),
    ];
  };
  const standText = (own: Statement, isLate: boolean): string | undefined => {
    const { player } = own;
    if (player === undefined || isGone(player.id)) return undefined;
    const [old, next] = [playersWas?.get(player.id), playersNow?.get(player.id)];
    const isCreated = /^create /iu.test(own.said);
    if (next === undefined || (isSame(old, next) && isCreated === isLate)) return own.raw;
    const id = nameOf(player.id);
    // It says no more than before of what others say of it
    const label = isSame(old?.label, next.label) ? player.label : next.label;
    return `${isLate ? 'create ' : ''}${playerText({ id, label: player.id === label || next.label === id ? id : label, figure: next.figure })}`;
  };
  /** Who comes or goes with a message does so with the next one after it. */
  const nextTo = (from: number, id: string, isTo: boolean): Told | undefined =>
    statements
      .slice(from)
      .map(({ cues: [cue] }) => cue)
      .find(
        (cue) =>
          cue?.step.kind === 'message' && (cue.step.to === id || (!isTo && cue.step.from === id)),
      );
  const isWith = (told: Told | undefined, id: string, isTo: boolean): boolean => {
    if (told === undefined || !isLeft(told)) return false;
    const step = nowOf(told);
    return (
      step.kind === 'message' && (step.to === nameOf(id) || (!isTo && step.from === nameOf(id)))
    );
  };

  const parts = statements.flatMap((own, i): Part[] => {
    const { gap, raw, player, company, cues, said } = own;
    const [told, ...others] = cues;
    if (company !== undefined) {
      const [old, next] = [was, now].map(({ companies }) =>
        companies.find(({ key }) => key === company),
      );
      const isEnd = /^end$/iu.test(said);
      const isOther = old?.label !== next?.label || old?.fill !== next?.fill;
      const text = isEnd || !isOther || next === undefined ? raw : companyText(next);
      return [
        {
          gap,
          raw: old !== undefined && next === undefined ? undefined : text,
          y: last,
          cues: [],
          stands: isEnd ? '' : company,
        },
      ];
    }
    if (told === undefined) {
      if (player !== undefined)
        return [{ gap, raw: standText(own, false), y: last, cues: [], stands: nameOf(player.id) }];
      const {
        word = '',
        id = '',
        rest = '',
      } = /^(?<word>links?|properties|details) (?<id>[^:]+?)\s?:(?<rest>.*)$/iu.exec(said)
        ?.groups ?? {};
      const text = names.has(id) ? `${word} ${nameOf(id)}:${rest}` : raw;
      return [{ gap, raw: isGone(id) ? undefined : text, y: last, cues: [] }];
    }
    const { step } = told;
    if (step.kind === 'comes' || step.kind === 'goes') {
      const isTo = step.kind === 'comes';
      const message = nextTo(i, step.id, isTo);
      const isAsBefore = message === undefined || isWith(message, step.id, isTo);
      // It goes where the message does, and that has not been looked at yet
      const [old, next] = [cueIn(before, message?.key ?? ''), cueIn(after, message?.key ?? '')];
      const isMoved = old !== undefined && next !== undefined && !near(old.y, next.y);
      const y = isMoved ? next.y : last;
      const isCut = step.kind === 'goes' && was.crossed.has(step.id) && !now.crossed.has(step.id);
      const isHere = isAsBefore && !isCut && !isGone(step.id);
      const text = isTo ? standText(own, isHere) : `destroy ${nameOf(step.id)}`;
      return [
        {
          gap,
          raw: isTo ? text : isHere ? (names.has(step.id) ? text : raw) : undefined,
          y,
          cues: isHere ? [{ key: told.key, step: nowOf(told) }] : [],
          goesWith: isHere ? message?.key : undefined,
          isMoved,
          ...(isTo && !isHere ? { stands: nameOf(step.id) } : {}),
        },
      ];
    }
    const y = heightOf(told.key);
    others.forEach(({ key }) => {
      heightOf(key);
    });
    if (step.kind === 'message') return messageParts(own, told, others, y);
    if (!isLeft(told)) return [{ gap, raw: undefined, y, cues: [] }];
    const next = nowOf(told);
    const isOther = !isSame(next, step);
    // The word for a further part goes by that of its frame
    const text =
      step.kind === 'part'
        ? (word: string) => (isOther || word !== wordWas(told) ? stepText(next, { word }) : raw)
        : isOther
          ? stepText(next)
          : raw;
    return [{ gap, raw: text, y, cues: [{ ...told, step: next }], isMoved: moved.has(told.key) }];
  });
  const old = new Set(statements.flatMap(({ cues }) => cues.map(({ key }) => key)));
  const added = now.cues.flatMap(({ key, y, step, frame }): Part[] => {
    if (old.has(key) || (isKnown(key) && !old.has(key))) return [];
    const next = underNames(step, nameOf);
    const raw = step.kind === 'part' ? (word: string) => stepText(next, { word }) : stepText(next);
    return [{ gap: undefined, raw, y, cues: [{ key, step: next, frame }] }];
  });
  return inOrder([...parts, ...added]);
}
