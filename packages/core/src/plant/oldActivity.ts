/** Activity diagrams as PlantUML had them first: `(*) --> "First step"`, `if "ready?" then`, `-->[yes] "Go"`. */
import { readLines } from '../written/lines';
import { drafting, type Sketch, type SketchNode } from '../written/sketch';
import { BLACK } from '../written/states';
import { lookIn, PASSED, saidIn } from './text';

const STEP = String.raw`\(\*(?:top)?\)|"[^"]*"|===[^=]+===|[\p{L}\p{N}_][\p{L}\p{N}_.]*`;
const ARROW = String.raw`-[-.]*(?:\[[^\]]*\])?(?:left|right|up|down|le|ri|do|[lrud])?(?:\[[^\]]*\])?[-.]*>`;
const JOIN = new RegExp(
  String.raw`^(?:(?<from>${STEP})(?: as (?<fromAlias>[\p{L}\p{N}_]+))? ?)?${ARROW} ?(?:\[(?<label>[^\]]*)\])? ?(?<to>${STEP})(?: as (?<alias>[\p{L}\p{N}_]+))?(?: ?<<.*?>>)?(?: ?(?<color>#\S+))?$`,
  'iu',
);
const DOT = { width: 24, height: 24 };
const START = '(*) start';
const END = '(*) end';

/** A step whose text goes over several lines, put into the first of them. */
const inOne = (text: string): string =>
  text.replaceAll(/"[^"]*"[^"\n]*/gu, (said) => {
    const lines = said.split('\n').map((line) => line.trim());
    return lines.join(String.raw`\n`) + lines.slice(1).fill('\n').join('');
  });

export function readOldActivity(text: string): Sketch {
  const draft = drafting();
  const aliases = new Map<string, string>();
  const asked: string[] = [];
  let last: string | undefined;
  let count = 0;

  const known = (written: string, isEnd: boolean, alias?: string): string => {
    if (written.startsWith('(*')) {
      const id = isEnd ? END : START;
      const what: Partial<SketchNode> = isEnd
        ? { shape: 'doubleEllipse' }
        : { shape: 'ellipse', look: BLACK };
      draft.node(id, { ...what, size: DOT, label: '' });
      return id;
    }
    if (written.startsWith('===')) {
      draft.node(written, {
        shape: 'rectangle',
        size: { width: 120, height: 8 },
        look: BLACK,
        label: '',
      });
      return written;
    }
    const label = saidIn(written.replaceAll('"', ''));
    const id = aliases.get(label) ?? label;
    if (alias !== undefined) aliases.set(alias, id);
    draft.node(id, { shape: 'roundedRectangle', ...(id === label ? { label } : {}) });
    return id;
  };
  /** Nothing when there is nothing that it could go on from. */
  const join = (from: string | undefined, to: string, label = ''): true | null => {
    if (from === undefined) return null;
    draft.edges.push({ from, to, label: saidIn(label), start: 'none', end: 'classic' });
    last = to;
    return true;
  };

  const ask = (said: string, label = ''): true | null => {
    count += 1;
    const id = `if ${String(count)}`;
    draft.node(id, { label: saidIn(said), shape: 'rhombus' });
    asked.push(id);
    if (last !== undefined) return join(last, id, label);
    last = id;
    return true;
  };

  readLines(inOne(text), [
    [
      JOIN,
      ({ from, fromAlias, label, to = '', alias, color }) => {
        const start = from === undefined ? last : known(from, false, fromAlias);
        const end = known(to, true, alias);
        if (color !== undefined) draft.node(end, { look: lookIn(color) });
        return join(start, end, label);
      },
    ],
    [
      new RegExp(
        String.raw`^(?:${ARROW} ?(?:\[(?<label>[^\]]*)\])? ?)?if ?"?(?<said>[^"]*?)"? ?then$`,
        'iu',
      ),
      ({ said = '', label }) => ask(said, label),
    ],
    [
      /^else$/iu,
      () => {
        last = asked.at(-1);
        return last === undefined ? null : true;
      },
    ],
    [/^end ?if$/iu, () => (asked.pop() === undefined ? null : true)],
    [
      /^partition (?<name>"[^"]*"|[^{#]+?) ?(?<color>#\S+)?(?: ?\{)?$/iu,
      ({ name = '', color }) => {
        const label = saidIn(name.replaceAll('"', ''));
        draft.openGroup(`partition ${label}`, label, { look: lookIn(color) });
      },
    ],
    [/^(?:\}|end ?partition)$/iu, () => (draft.closeGroup() ? true : null)],
    [
      /^note (?:left|right|top|bottom)(?: ?#\S+)? ?: ?(?<said>.*)$/iu,
      ({ said = '' }) => {
        if (last === undefined) return null;
        const label = saidIn(said);
        draft.node(`note ${label}`, { label, shape: 'note' });
        const look = { dash: [3, 3] };
        draft.edges.push({
          from: last,
          to: `note ${label}`,
          label: '',
          start: 'none',
          end: 'none',
          look,
        });
        return true;
      },
    ],
    [PASSED, () => undefined],
  ]);
  return draft.finish();
}
