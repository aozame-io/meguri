/** The statements of a sequence diagram, each with what happens in it. */
import { parseLines, type TextLine } from './lineText';
import type { Cue } from './score';
import type { Player, Step } from './script';
import { readSequence } from './sequence';

/** A step without its height. */
export type Told = Omit<Cue, 'y'>;
export type Statement = TextLine & {
  /** Who it tells of, or who comes with it. */
  readonly player: Player | undefined;
  /** What happens, under the keys that a `Score` has for it: a message, then who begins or ends to work with it. */
  readonly cues: readonly Told[];
  /** The key of a company, where the statement is the beginning or the end of its box. */
  readonly company: string | undefined;
};

/** What a line says by itself. */
function readLine(said: string): { player?: Player; step?: Step; isBox?: boolean } {
  if (/^end$/iu.test(said)) return { step: { kind: 'close' } };
  // In a frame, because some can only be there. That one is closed again at the end
  const { players, companies, steps } = readSequence(`sequenceDiagram\nloop\n${said}`);
  const step = steps.length > 2 ? steps[1] : undefined;
  const isPlayer = /^(?:create )?(?:participant|actor) /iu.test(said);
  return {
    isBox: companies.length > 0,
    ...(step === undefined ? {} : { step }),
    ...(isPlayer && players[0] !== undefined ? { player: players[0] } : {}),
  };
}

export function statementsOf(text: string): {
  head: string;
  statements: Statement[];
  rest: string;
} {
  const { head, lines, rest } = parseLines(text);
  let [messages, notes, bars, frames, boxes] = [0, 0, 0, 0, 0];
  const working = new Map<string, string[]>();
  const leaving = new Set<string>();
  const open: { key: string; parts: number }[] = [];
  let company: string | undefined;
  /** Only the whole text knows which number each message has. */
  const numbers = readSequence(text).steps.flatMap((step) =>
    step.kind === 'message' ? [step.number] : [],
  );

  const work = (id: string, begins: boolean): Statement['cues'] => {
    const own = working.get(id) ?? [];
    working.set(id, own);
    const step = { kind: 'work', id, begins } as const;
    if (!begins) {
      const bar = own.pop();
      return [{ key: bar === undefined ? 'nothing' : `${bar} ends`, step }];
    }
    own.push(`bar ${String(bars)}`);
    bars += 1;
    return [{ key: `${own.at(-1) ?? ''} begins`, step }];
  };
  const cuesOf = (step: Step): Statement['cues'] => {
    switch (step.kind) {
      case 'message': {
        messages += 1;
        const cues = [
          {
            key: `message ${String(messages - 1)}`,
            step: { ...step, number: numbers[messages - 1] },
          },
          ...(step.begins ? work(step.to, true) : []),
          ...(step.ends ? work(step.from, false) : []),
        ];
        // Who goes ends all work
        [step.from, step.to].forEach((id) => {
          if (leaving.delete(id)) working.delete(id);
        });
        return cues;
      }
      case 'note': {
        notes += 1;
        return [{ key: `note ${String(notes - 1)}`, step }];
      }
      case 'work': {
        return work(step.id, step.begins);
      }
      case 'comes': {
        return [{ key: `comes ${step.id}`, step }];
      }
      case 'goes': {
        leaving.add(step.id);
        return [{ key: `goes ${step.id}`, step }];
      }
      case 'open': {
        const key = `frame ${String(frames)}`;
        open.push({ key, parts: 0 });
        frames += 1;
        return [{ key, step, frame: key }];
      }
      case 'part': {
        const frame = open.at(-1);
        if (frame === undefined) return [];
        frame.parts += 1;
        return [
          { key: `rule ${String(frame.parts)} of ${frame.key.slice(6)}`, step, frame: frame.key },
        ];
      }
      case 'close': {
        const frame = open.pop()?.key ?? '';
        return [{ key: `${frame} closes`, step, frame }];
      }
      default: {
        return [];
      }
    }
  };
  const statementOf = (line: TextLine): Statement => {
    const { player, step, isBox = false } = readLine(line.said);
    if (isBox) {
      company = `company ${String(boxes)}`;
      boxes += 1;
      return { ...line, player, cues: [], company };
    }
    if (step?.kind === 'close' && company !== undefined) {
      const closed = company;
      company = undefined;
      return { ...line, player, cues: [], company: closed };
    }
    return { ...line, player, cues: step === undefined ? [] : cuesOf(step), company: undefined };
  };
  return { head, statements: lines.map(statementOf), rest };
}
