/** State diagrams of Mermaid: `[*] --> Still`. */
import { bare, readLines } from './lines';
import { directionOf, drafting, type Sketch, type SketchNode } from './sketch';
import { classes, labelOf } from './words';

export const BLACK = { fill: '#000000' } as const;
const BAR: Partial<SketchNode> = {
  label: '',
  shape: 'rectangle',
  size: { width: 80, height: 10 },
  look: BLACK,
};
export const SIGNS: Readonly<Record<string, Partial<SketchNode>>> = {
  choice: { label: '', shape: 'rhombus', size: { width: 30, height: 30 } },
  fork: BAR,
  join: BAR,
};
/** Notes over several lines. */
export const NOTE =
  /^(?<head>[^\S\n]*note\s+(?:right|left)\s+of\s+[^\s:]+)[^\S\n]*\n(?<text>[\s\S]*?)\n[^\S\n]*end[^\S\n]+note[^\S\n]*$/gimu;

/** A note over several lines, put into its first one; the others stay empty. */
export const joined = (text: string): string =>
  text.replaceAll(NOTE, (_, head: string, inner: string) => {
    const lines = inner.split('\n').map((line) => line.trim());
    return `${head} : ${lines.join('<br>')}${'\n'.repeat(lines.length + 1)}`;
  });

/** The text without comments, also behind something else. All that stays is where it was. */
export const cleanStates = (text: string): string =>
  bare(text).replaceAll(/[^\S\n]%%[^\n]*/gu, (comment) => ' '.repeat(comment.length));

export const EDGE =
  /^(?<from>[^\s:]+)(?::::(?<fromWorn>[\w-]+))?\s*-->\s*(?<to>[^\s:]+)(?::::(?<toWorn>[\w-]+))?\s*(?::(?<label>.*))?$/du;
export const OPEN = /^state\s+(?:(?<quoted>"[^"]*")\s+as\s+)?(?<id>[^\s{]+)\s*\{$/du;
export const NAMED = /^state\s+(?<quoted>"[^"]*")\s+as\s+(?<id>[^\s:]+)(?::::(?<worn>[\w-]+))?$/du;
export const STATE =
  /^state\s+(?<id>[^\s:]+?)(?::::(?<worn>[\w-]+))?(?:\s*(?:<<|\[\[)(?<sign>\w+)(?:>>|\]\]))?$/du;
export const NOTE_OF = /^note\s+(?<side>right|left)\s+of\s+(?<of>[^\s:]+)\s*:(?<text>.*)$/diu;
export const PLAIN = /^(?<id>[^\s:{}]+)(?::::(?<worn>[\w-]+))?\s*(?::(?<label>.+))?$/du;

export function readStates(whole: string): Sketch {
  const draft = drafting();
  const looks = classes();
  /** Each machine within another starts and ends for itself, and so does each part of it that runs beside others. */
  const inside: string[] = [''];
  let notes = 0;
  const parts = new Map<string, number>();

  const state = (id: string, worn?: string, isEnd = false): string => {
    if (worn !== undefined) looks.wear(id, worn);
    if (id !== '[*]') {
      draft.node(id, draft.nodes.has(id) ? {} : { shape: 'roundedRectangle' });
      return id;
    }
    const dot = `${isEnd ? 'end' : 'start'} of ${inside.at(-1) ?? ''}`;
    const shape = isEnd ? 'doubleEllipse' : 'ellipse';
    draft.node(dot, {
      label: '',
      shape,
      size: { width: 20, height: 20 },
      look: isEnd ? {} : BLACK,
    });
    return dot;
  };

  readLines(joined(cleanStates(whole)), [
    [
      EDGE,
      ({ from = '', to = '', label = '', fromWorn, toWorn }) => {
        const [a, b] = [state(from, fromWorn), state(to, toWorn, true)];
        draft.edges.push({ from: a, to: b, label: labelOf(label), start: 'none', end: 'classic' });
      },
    ],
    [
      OPEN,
      ({ quoted, id = '' }) => {
        draft.openGroup(id, labelOf(quoted ?? draft.nodes.get(id)?.label ?? id));
        inside.push(id);
      },
    ],
    [
      NAMED,
      ({ quoted = '', id = '', worn }) => {
        draft.node(state(id, worn), { label: labelOf(quoted) });
      },
    ],
    [
      STATE,
      ({ id = '', worn, sign = '' }) => {
        draft.node(state(id, worn), SIGNS[sign.toLowerCase()] ?? {});
      },
    ],
    [
      NOTE_OF,
      ({ of = '', text = '' }) => {
        notes += 1;
        const [at, id] = [state(of), `note ${String(notes)}`];
        draft.node(id, { label: labelOf(text), shape: 'note', group: draft.nodes.get(at)?.group });
        const look = { dash: [3, 3] };
        draft.edges.push({ from: at, to: id, label: '', start: 'none', end: 'none', look });
      },
    ],
    [
      /^\}$/u,
      () => {
        inside.pop();
        return draft.closeGroup();
      },
    ],
    [
      /^--$/u,
      () => {
        const [own = ''] = (inside.pop() ?? '').split(' ');
        const number = (parts.get(own) ?? 0) + 1;
        parts.set(own, number);
        inside.push(`${own} ${String(number)}`);
      },
    ],
    [/^direction\s+(?<to>\w+)$/u, ({ to }) => draft.turn(directionOf(to) ?? 'down')],
    [/^(?<line>(?:classDef|class|style)\s.*)$/u, ({ line = '' }) => looks.read(line)],
    [/^(?:accTitle|accDescr|title|hide|scale|click)\b/u, () => undefined],
    [
      PLAIN,
      ({ id = '', worn, label }) => {
        const named = state(id, worn);
        const group = draft.groups.get(named);
        if (label === undefined) return;
        if (group === undefined) draft.node(named, { label: labelOf(label) });
        else draft.groups.set(named, { ...group, label: labelOf(label) });
      },
    ],
  ]);
  looks.looksOf(draft.nodes.keys()).forEach((look, id) => {
    draft.node(id, { look });
  });
  return draft.finish();
}
