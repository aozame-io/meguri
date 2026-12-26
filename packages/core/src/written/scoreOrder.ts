/** Puts the statements of a sequence diagram in an order that Mermaid can read. */
import type { Told } from './scoreLines';
import type { Step } from './script';

/** A statement with its place in the order. */
export type Part = {
  /** Nothing before one that is new. */
  readonly gap: string | undefined;
  /** What it says, nothing where it is gone. It can need the word of the frame that it is in. */
  readonly raw: string | undefined | ((word: string) => string);
  readonly y: number;
  readonly cues: readonly Told[];
  /** Of one that tells who takes part: the name, or that of a company, or nothing for the end of one. */
  readonly stands?: string | undefined;
  /** The key of the message that someone comes or goes with. */
  readonly goesWith?: string | undefined;
  /** Whether it has another place than before, so that it is to stand as far in as the others there. */
  readonly isMoved?: boolean;
};

/** Who has a part in it. */
export const namedIn = (step: Step): readonly string[] => {
  if (step.kind === 'message') return [step.from, step.to];
  if (step.kind === 'note') return step.of;
  return step.kind === 'work' ? [step.id] : [];
};

/** Frames that lie across each other: the inner one ends where the outer one does, or a further part of that begins. */
function nested(parts: readonly Part[]): Part[] {
  const open: string[] = [];
  const closed = new Set<string>();
  const ends = new Map(
    parts.flatMap((part) => {
      const [cue] = part.cues;
      return cue?.step.kind === 'close' ? [[cue.frame ?? '', part] as const] : [];
    }),
  );
  return parts.flatMap((part): Part[] => {
    const [cue] = part.cues;
    const frame = cue?.frame;
    if (cue === undefined || frame === undefined) return [part];
    if (cue.step.kind === 'open') {
      open.push(frame);
      return [part];
    }
    if (closed.has(frame))
      return cue.step.kind === 'close' ? [] : [{ ...part, raw: undefined, cues: [] }];
    if (!open.includes(frame)) return [{ ...part, raw: undefined, cues: [] }];
    const inner = open.splice(open.indexOf(frame) + 1).toReversed();
    const before = inner.flatMap((key) => {
      closed.add(key);
      const end = ends.get(key);
      return end === undefined ? [] : [{ ...end, isMoved: true }];
    });
    if (cue.step.kind === 'close') {
      open.pop();
      closed.add(frame);
    }
    return [...before, part];
  });
}

/** Who comes or goes does so right before a message. One who is there already only takes part. */
function escorted(parts: readonly Part[]): Part[] {
  const seen = new Set<string>();
  const late = parts.filter(({ goesWith, raw }) => goesWith !== undefined && raw !== undefined);
  return parts.flatMap((part): Part[] => {
    if (late.includes(part)) return [];
    const own = late.filter(({ goesWith }) => part.cues.some(({ key }) => key === goesWith));
    const arriving = (one: Part): Part => {
      const step = one.cues[0]?.step;
      const isHere = step?.kind === 'comes' && seen.has(step.id);
      return isHere && typeof one.raw === 'string'
        ? { ...one, raw: one.raw.replace(/^create /iu, ''), cues: [], stands: step.id }
        : one;
    };
    const before = own.map(arriving);
    part.cues.forEach(({ step }) => {
      namedIn(step).forEach((id) => {
        seen.add(id);
      });
    });
    return [...before, part];
  });
}

/** `parts` by their heights: those of one height keep their order. */
export const inOrder = (parts: readonly Part[]): Part[] =>
  escorted(nested(parts.toSorted((a, b) => (a.y === b.y ? 0 : a.y < b.y ? -1 : 1))));
