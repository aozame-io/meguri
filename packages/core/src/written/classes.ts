/** Class diagrams of Mermaid: `Animal <|-- Duck`. */
import { bare, readLines } from './lines';
import { directionOf, drafting, type Sketch } from './sketch';
import { classes, labelOf } from './words';

const NAME = String.raw`(?:\x60[^\x60]+\x60|[\p{L}\p{N}_][\p{L}\p{N}_.-]*(?:~[^\s:]+~)?)`;
/** The signs of a line before and after it. */
export const HEADS: Readonly<Record<string, string>> = {
  '<|': 'blockHollow',
  '|>': 'blockHollow',
  '*': 'diamond',
  o: 'diamondHollow',
  '<': 'open',
  '>': 'open',
  '()': 'oval',
};
/** Either end can have each of them, whichever way it points. */
const HEAD = String.raw`(?:<\||\|>|\*|o|<|>|\(\))`;
export const RELATION = new RegExp(
  String.raw`^(?<from>${NAME})\s*(?<startLabel>"[^"]*")?\s*(?<start>${HEAD})?(?<line>--|\.\.)(?<end>${HEAD}(?<!o(?=[\p{L}\p{N}_])))?\s*(?<endLabel>"[^"]*")?\s*(?<to>${NAME})\s*(?::(?<label>.*))?$`,
  'du',
);
export const CLASS = new RegExp(
  String.raw`^class\s+(?<name>${NAME})\s*(?:\[(?<label>"[^"]*")\])?(?::::(?<worn>[\w-]+))?\s*(?:<<(?<kind>[^>]+)>>)?\s*(?<open>\{\s*(?<inner>.*?)(?<close>\})?)?$`,
  'du',
);
export const MEMBER = new RegExp(String.raw`^(?<name>${NAME})\s*:(?!:)(?<member>.*)$`, 'du');

/** `List~int~` is written `List<int>`. */
function generic(text: string): string {
  let isOpen = true;
  let left = (text.match(/~/gu)?.length ?? 0) >> 1;
  // The first one of a member says who sees it
  return text.replaceAll(/(?!^)~/gu, (_, at: number) => {
    const isLast = !/[\p{L}\p{N}_]/u.test(text[at + 1] ?? '');
    isOpen = !isLast && left > 0;
    if (isOpen) left -= 1;
    return isOpen ? '<' : '>';
  });
}

/** A member as it is read by a person. The signs for how its letters are to look are left out: static and abstract. */
export const memberOf = (text: string): string =>
  generic(labelOf(text.trim().replace(/[$*]$/u, '')));

type Class = {
  label: string | undefined;
  kind: string | undefined;
  fields: string[];
  methods: string[];
};

/** The name of a class without what it is made of: `List~int~`. */
export const idOf = (name: string): string => name.replaceAll('`', '').replace(/~.*$/u, '');

export const NAMESPACE = /^namespace\s+(?<id>[^\s{["]+)\s*(?:\[(?<label>"[^"]*")\])?\s*\{$/du;
export const NOTE = /^note\s+(?:for\s+(?<of>\S+)\s+)?(?<text>"[^"]*")$/du;
export const SIGN = /^<<(?<kind>[^>]+)>>\s*(?<name>\S+)$/du;

export function readClasses(whole: string): Sketch {
  const draft = drafting();
  const looks = classes();
  const known = new Map<string, Class>();
  let notes = 0;
  /** The class whose braces are open. */
  let current: Class | undefined;

  const classOf = (name: string): Class => {
    const id = idOf(name);
    draft.node(id);
    const before = known.get(id);
    if (before !== undefined) return before;
    const label = name.includes('~') ? generic(name) : undefined;
    const made: Class = { label, kind: undefined, fields: [], methods: [] };
    known.set(id, made);
    return made;
  };
  const addTo = (one: Class, text: string): void => {
    const member = text.trim();
    const kind = /^<<(?<kind>.+)>>$/u.exec(member)?.groups?.['kind'];
    if (kind !== undefined) one.kind = kind.trim();
    else if (member !== '')
      (member.includes('(') ? one.methods : one.fields).push(memberOf(member));
  };
  const addNote = (text: string, of?: string): void => {
    notes += 1;
    const id = `note ${String(notes)}`;
    draft.node(id, { label: labelOf(text), shape: 'note' });
    if (of === undefined) return;
    classOf(of);
    const look = { dash: [3, 3] };
    draft.edges.push({ from: id, to: idOf(of), label: '', start: 'none', end: 'none', look });
  };

  readLines(bare(whole), [
    [
      /^(?<line>.*)$/u,
      ({ line = '' }) => {
        if (current === undefined) return false;
        const isEnd = line.endsWith('}');
        addTo(current, isEnd ? line.slice(0, -1) : line);
        if (isEnd) current = undefined;
        return true;
      },
    ],
    [
      CLASS,
      ({ name = '', label, worn, kind, open, inner = '', close }) => {
        const one = classOf(name);
        if (label !== undefined) one.label = labelOf(label);
        if (worn !== undefined) looks.wear(idOf(name), worn);
        if (kind !== undefined) one.kind = kind.trim();
        inner.split(';').forEach((member) => {
          addTo(one, member);
        });
        if (open !== undefined && close === undefined) current = one;
      },
    ],
    [
      RELATION,
      ({ from = '', to = '', start = '', end = '', line, label = '', startLabel, endLabel }) => {
        classOf(from);
        classOf(to);
        draft.edges.push({
          from: idOf(from),
          to: idOf(to),
          label: labelOf(label),
          start: HEADS[start] ?? 'none',
          end: HEADS[end] ?? 'none',
          startLabel: startLabel === undefined ? undefined : labelOf(startLabel),
          endLabel: endLabel === undefined ? undefined : labelOf(endLabel),
          look: line === '..' ? { dash: [3, 3] } : {},
        });
      },
    ],
    [NAMESPACE, ({ id = '', label }) => draft.openGroup(id, labelOf(label ?? id))],
    [/^\}$/u, () => draft.closeGroup()],
    [/^direction\s+(?<to>\w+)$/u, ({ to }) => draft.turn(directionOf(to) ?? 'down')],
    [NOTE, ({ of, text = '' }) => addNote(text, of)],
    [
      SIGN,
      ({ kind = '', name = '' }) => {
        classOf(name).kind = kind.trim();
      },
    ],
    [/^(?<line>(?:classDef|cssClass|style)\s.*)$/u, ({ line = '' }) => looks.read(line)],
    [/^(?:accTitle|accDescr|title|link|click|callback)\b/u, () => undefined],
    [MEMBER, ({ name = '', member = '' }) => addTo(classOf(name), member)],
  ]);
  const looksOf = looks.looksOf(draft.nodes.keys());
  known.forEach(({ label: own, kind, fields, methods }, id) => {
    const label = own ?? id;
    draft.node(id, {
      label: kind === undefined ? label : `«${kind}»\n${label}`,
      shape: 'swimlane',
      rows: [fields, methods].filter((rows) => rows.length > 0),
      look: looksOf.get(id),
    });
  });
  return draft.finish();
}
