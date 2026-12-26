/** State diagrams of PlantUML: `[*] --> Idle`. */
import { readLines } from '../written/lines';
import { drafting, type Sketch, type SketchNode } from '../written/sketch';
import { SIGNS } from '../written/states';
import { LINK, linkIn } from './links';
import { lookIn, PASSED, saidIn } from './text';

const BLACK = { fill: '#000000' };
const DOT = { width: 20, height: 20 };
const POINT: Partial<SketchNode> = {
  shape: 'ellipse',
  size: { width: 16, height: 16 },
  isSmall: true,
};
const HISTORY = { shape: 'ellipse', size: { width: 30, height: 30 } };
const MARKS: Readonly<Record<string, Partial<SketchNode>>> = {
  ...SIGNS,
  start: { label: '', shape: 'ellipse', size: DOT, look: BLACK },
  end: { label: '', shape: 'doubleEllipse', size: DOT },
  history: { ...HISTORY, label: 'H' },
  'history*': { ...HISTORY, label: 'H*' },
  entrypoint: POINT,
  exitpoint: POINT,
  inputpin: POINT,
  outputpin: POINT,
  sdlreceive: { shape: 'step', flipped: true },
};
const NAME = String.raw`(?:[\p{L}\p{N}_.]*\[(?:\*|H\*?)\]|"[^"]*"|[\p{L}\p{N}_.]+)`;
const TAIL = String.raw`(?: ?<<(?<sign>[\w*]+)>>)?(?: ?(?<color>#[^\s{]+))?(?: ?##\S*)?`;
const MOVE = new RegExp(
  String.raw`^(?<from>${NAME})(?: ?<<\w+>>)? ?${LINK} ?(?<to>${NAME})(?: ?<<\w+>>)?(?: ?#\S+)?(?: ?: ?(?<label>.*))?$`,
  'iu',
);
const DECLARED = new RegExp(
  String.raw`^state (?<name>${NAME})(?: as (?<alias>${NAME}))? ?${TAIL}(?: ?: ?(?<said>.*)| ?(?<open>\{)(?<close> ?\})?)?$`,
  'iu',
);

const headed = (head: string): string => (head === 'open' ? 'classic' : head);

export function readStates(text: string): Sketch {
  const draft = drafting();
  /** Each machine within another starts and ends for itself, and so does each part of it that runs beside others. */
  const inside: string[] = [''];
  const said = new Map<string, string[]>();
  let last: string | undefined;
  let count = 0;

  const state = (written: string, isEnd = false): string => {
    const name = written.replaceAll('"', '');
    const [, of = '', sign] = /^(.*)\[(\*|H\*?)\]$/iu.exec(name) ?? [];
    if (sign === undefined) {
      draft.node(name, draft.nodes.has(name) ? {} : { shape: 'roundedRectangle' });
      last = name;
      return name;
    }
    const isDot = sign === '*';
    const kind = isDot ? (isEnd ? 'end' : 'start') : sign === 'H*' ? 'history*' : 'history';
    const id = `${kind} of ${of === '' ? (inside.at(-1) ?? '') : of}`;
    draft.node(id, MARKS[kind]);
    return id;
  };
  const tell = (id: string, words: string): void => {
    said.set(id, [...(said.get(id) ?? []), saidIn(words)]);
  };
  const next = (): void => {
    count += 1;
    inside[inside.length - 1] = `${inside.at(-1) ?? ''} ${String(count)}`;
  };

  readLines(text, [
    [
      MOVE,
      (found) => {
        const { from = '', to = '' } = found;
        // `A <-- B` goes to A
        const isTurned = found['start'] !== undefined && found['end'] === undefined;
        const [a, b] = [state(from, isTurned), state(to, !isTurned)];
        const link = linkIn(found);
        draft.edges.push({
          ...link,
          from: a,
          to: b,
          start: headed(link.start),
          end: headed(link.end),
        });
      },
    ],
    [
      DECLARED,
      ({ name = '', alias, sign = '', color, said: words, open, close }) => {
        const isTurned = alias?.startsWith('"') === true;
        const short = (isTurned ? name : (alias ?? name)).replaceAll('"', '');
        const label = isTurned ? alias : alias === undefined ? undefined : name;
        const look = lookIn(color);
        if (open !== undefined) {
          draft.openGroup(short, saidIn(label ?? draft.nodes.get(short)?.label ?? short), { look });
          inside.push(short);
          if (close !== undefined) {
            inside.pop();
            draft.closeGroup();
          }
          return;
        }
        const id = state(short);
        if (label !== undefined) draft.node(id, { label: saidIn(label) });
        // Signs such as a choice say nothing
        draft.node(id, MARKS[sign.toLowerCase()]);
        draft.node(id, { look });
        if (words !== undefined) tell(id, words);
      },
    ],
    [
      /^\}$/u,
      () => {
        inside.pop();
        return draft.closeGroup() ? true : null;
      },
    ],
    [/^(?:--+|\|\|)$/u, next],
    [
      /^(?<way>left to right|top to bottom) direction$/iu,
      ({ way = '' }) => draft.turn(way.startsWith('l') ? 'right' : 'down'),
    ],
    [
      new RegExp(
        String.raw`^note (?:left|right|top|bottom)(?: of (?<of>${NAME}))?(?: ?#\S+)? ?: ?(?<words>.*)$`,
        'iu',
      ),
      ({ of, words = '' }) => {
        const at = of === undefined ? last : state(of);
        if (at === undefined) return null;
        count += 1;
        const id = `note ${String(count)}`;
        draft.node(id, { label: saidIn(words), shape: 'note', group: draft.nodes.get(at)?.group });
        const look = { dash: [3, 3] };
        return draft.edges.push({ from: at, to: id, label: '', start: 'none', end: 'none', look });
      },
    ],
    [
      /^note on link(?: ?#\S+)? ?: ?(?<words>.*)$/iu,
      ({ words = '' }) => {
        const line = draft.edges.pop();
        if (line === undefined) return null;
        const label = [line.label, saidIn(words)].filter((one) => one !== '').join('\n');
        return draft.edges.push({ ...line, label });
      },
    ],
    [
      /^note "(?<words>[^"]*)" as (?<id>\S+)(?: #\S+)?$/iu,
      ({ words = '', id = '' }) => draft.node(id, { label: saidIn(words), shape: 'note' }),
    ],
    [PASSED, () => undefined],
    [
      new RegExp(String.raw`^(?<name>${NAME}) ?: ?(?<words>.+)$`, 'u'),
      ({ name = '', words = '' }) => tell(state(name), words),
    ],
  ]);
  said.forEach((lines, id) => {
    const [node, group] = [draft.nodes.get(id), draft.groups.get(id)];
    const label = [node?.label ?? group?.label ?? id, ...lines].join('\n');
    if (group === undefined) draft.node(id, { label });
    else draft.groups.set(id, { ...group, label: [group.label, ...lines].join(' – ') });
  });
  return draft.finish();
}
