/** Use case diagrams: `actor User`, `Login("Sign in")`, `systemBoundary Shop … end` and `User --> Login`. */
import { keyOfArrow } from '../looks';
import type { Line } from '../model';
import { quoted } from '../written/saying';
import { directionOf, drafting, type SketchEdge } from '../written/sketch';
import { classes } from '../written/words';
import { graphOn, wearersIn } from './graph';
import type { Kind, Statement } from './kind';
import { foundIn } from './lines';
import { labelIn } from './side';
import {
  ABOUT,
  actorsIn,
  ALONE,
  apart,
  BOUNDARY,
  HEADS,
  idOf,
  JSON_TABLE,
  NAME,
  NOTE,
  oneIn,
  readLines,
  RELATION,
  rowsOf,
  shownIn,
  textOf,
  type One,
} from './usecaseText';

const relationIn = (label: string): string => label.replaceAll(/[«»<>\s]/gu, '').toLowerCase();
const isRelation = (word: string): boolean => word === 'include' || word === 'extend';

const signOf = (key = 'none', arrow = '>'): string =>
  key === 'none' ? '' : key.startsWith('oval') ? 'o' : key === 'cross' ? 'x' : arrow;
function arrowFor(label: string, { start, end }: Line): string {
  if (isRelation(relationIn(label))) return `..> : ${relationIn(label)}`;
  const [first, last] = [start, end].map((head) => keyOfArrow(head));
  if (last?.startsWith('block') === true && label === '') return '--|>';
  const [tail, tip] = [signOf(first, '<'), signOf(last)];
  // Only one end has a sign there
  if (label !== '')
    return tip === '' ? `${tail}-- ${quoted(label)} --` : `-- ${quoted(label)} --${tip}`;
  return tip === '' ? `${tail}--` : `--${tip}`;
}

export const USE_CASE: Kind = {
  header: /^usecase(?:-beta)?\b/u,
  tell(text, home) {
    const { head, lines, wrong } = readLines(text);
    const says: Statement[] = [{ at: head.at }];
    const draft = drafting();
    draft.turn('right');
    const worn = classes();
    const edges: { at: number; edge: SketchEdge }[] = [];
    let boundary: string | undefined;
    let notes = 0;
    const known = new Set<string>();
    const put = (own: One, isActor: boolean): void => {
      if (own.worn !== '') worn.wear(own.id, own.worn);
      draft.node(own.id, {
        label: shownIn(own),
        ...(isActor ? { shape: 'person', isSmall: true } : { shape: own.shape }),
      });
    };
    lines.forEach((line) => {
      const relation = foundIn(line, RELATION);
      if (relation !== undefined && boundary === undefined) {
        const { words, at } = relation;
        const [a, b] = [oneIn(relation, 'a'), oneIn(relation, 'b')];
        [a, b].forEach((own, i) => {
          const isActor = i === 0 && words['actor'] !== undefined;
          if (own.isTold || isActor || !draft.nodes.has(own.id))
            put(own, isActor || draft.nodes.get(own.id)?.shape === 'person');
        });
        const { word, general, open = '', shut = '', label, plain = '' } = words;
        const isLabelled = label !== undefined;
        const [first, last] = isLabelled ? [open, shut] : [plain, plain];
        const end = word === undefined ? (HEADS[last.slice(-1)] ?? 'none') : 'open';
        const edge: SketchEdge = {
          from: a.id,
          to: b.id,
          label:
            word === undefined
              ? textOf(label ?? '')
              : `«${word.replace(/^.*:\s*/u, '').toLowerCase()}»`,
          start: HEADS[first.slice(0, 1)] ?? 'none',
          end: general === undefined ? end : 'blockHollow',
          look: word === undefined ? {} : { dash: [6, 4] },
        };
        draft.edges.push(edge);
        edges.push({ at: says.length, edge });
        const placed = (['label', 'word', 'plain', 'general'] as const).filter(
          (field) => words[field] !== undefined,
        );
        says.push({
          at: line.at,
          words: {
            ...Object.fromEntries(placed.map((field) => [field, at(field)])),
            from: at('aname'),
            to: at('bname'),
          },
        });
        return;
      }
      const turn = /^direction\s+(?<to>TB|TD|BT|LR|RL)$/u.exec(line.said)?.groups?.['to'];
      if (turn !== undefined && boundary === undefined) {
        draft.turn(directionOf(turn) ?? 'right');
        says.push({ at: line.at });
        return;
      }
      const frame = foundIn(line, BOUNDARY);
      if (frame !== undefined) {
        const own = oneIn(frame);
        if (boundary !== undefined || known.has(own.id)) throw wrong(line);
        known.add(own.id);
        if (own.worn !== '') worn.wear(own.id, own.worn);
        draft.openGroup(own.id, own.label);
        boundary = own.id;
        says.push({ id: own.id, name: own.id, at: line.at, isNode: true, words: own.words });
        return;
      }
      if (line.said === 'end') {
        if (boundary === undefined) throw wrong(line);
        draft.closeGroup();
        says.push({ at: line.at, closes: boundary });
        boundary = undefined;
        return;
      }
      const actors = actorsIn(line);
      if (actors !== undefined) {
        const all = actors.map((found) => oneIn(found));
        all.forEach((own) => {
          put(own, true);
        });
        const [first] = all;
        if (all.length === 1 && first !== undefined && !known.has(first.id)) {
          known.add(first.id);
          const { id, words } = first;
          says.push({ id, name: id, at: line.at, isNode: true, parent: boundary, words });
        } else says.push({ at: line.at });
        return;
      }
      const note = foundIn(line, NOTE);
      if (note !== undefined && boundary === undefined) {
        const { name = '', label = '' } = note.words;
        notes += 1;
        const id = `note ${String(notes)}`;
        if (!draft.nodes.has(name)) draft.node(name, { shape: 'ellipse' });
        draft.node(id, { label: textOf(label), shape: 'note' });
        draft.edges.push({
          from: name,
          to: id,
          label: '',
          start: 'none',
          end: 'none',
          look: { dash: [2, 3] },
        });
        says.push({
          id,
          at: line.at,
          words: { note: note.at('label') },
          refs: [{ at: note.at('name'), name }],
          least: 1,
        });
        return;
      }
      const table = foundIn(line, JSON_TABLE);
      if (table !== undefined && boundary === undefined) {
        const { name = '', json = '', worn: names = '' } = table.words;
        const rows = rowsOf(json);
        if (rows === undefined) throw wrong(line);
        worn.wear(name, names);
        draft.node(name, { label: name, shape: 'swimlane', rows: [rows] });
        says.push({ id: name, name, at: line.at });
        return;
      }
      if (boundary === undefined && worn.read(line.said)) {
        says.push({ at: line.at, ...wearersIn(line) });
        return;
      }
      const alone = foundIn(line, ALONE);
      // `Shop@{ type: package }` only tells more of one
      if (alone === undefined || (ABOUT.test(line.said) && boundary === undefined)) {
        if (alone === undefined) throw wrong(line);
        const name = idOf(alone.words['name'] ?? '');
        says.push({ at: line.at, refs: [{ at: alone.at('name'), name }], least: 1 });
        return;
      }
      const own = oneIn(alone);
      put(own, draft.nodes.get(own.id)?.shape === 'person');
      if (known.has(own.id)) says.push({ at: line.at });
      else
        says.push({
          id: own.id,
          name: own.id,
          at: line.at,
          isNode: true,
          parent: boundary,
          words: own.words,
        });
      known.add(own.id);
    });
    worn.looksOf([...draft.nodes.keys(), ...draft.groups.keys()]).forEach((look, id) => {
      const group = draft.groups.get(id);
      if (group === undefined) draft.node(id, { look });
      else draft.groups.set(id, { ...group, look });
    });
    return graphOn(draft.finish(), home, says, edges);
  },
  valuesOf(thing) {
    const whole = labelIn(thing);
    if (thing.kind === 'line') return { label: whole, plain: whole, general: whole, word: whole };
    const { kind = '', label = whole } =
      /^«(?<kind>[^»\n]*)»\n(?<label>[\s\S]*)$/u.exec(whole)?.groups ?? {};
    return { label, bare: label, whole: label, note: whole, kind };
  },
  write(field, value, old) {
    if (field === 'word')
      return isRelation(relationIn(value))
        ? `..> : ${relationIn(value)}`
        : `-- ${quoted(value)} -->`;
    if (field === 'general') return value === '' ? old : `-- ${quoted(value)} -->`;
    if (field === 'kind') {
      if (value === '') return '';
      return /^[^<>\n]+$/u.test(value) ? `<<${value}>>` : undefined;
    }
    if (field === 'bare') return `(${quoted(value)})`;
    if (field === 'whole') return `${idOf(old)}(${quoted(value)})`;
    if (field !== 'plain') return field === 'label' || field === 'note' ? quoted(value) : value;
    if (value === '') return old;
    const [, first = '', last = ''] = /^(?<first>[<ox]?)-+(?<last>[>ox]?)$/u.exec(old) ?? [];
    return `${first}-- ${quoted(value)} --${last}`;
  },
  fits: (thing) => !thing.container,
  closing: 'end',
  anew({ thing, label, name }) {
    if (thing.kind !== 'shape' || ['text', 'note'].includes(thing.shape)) return undefined;
    const isBox = thing.shape === 'rectangle';
    const said =
      label === name && !isBox ? '' : isBox ? `[${quoted(label)}]` : `(${quoted(label)})`;
    if (thing.container) return `systemBoundary ${name}${said}`;
    return `${thing.shape === 'person' ? 'actor ' : ''}${name}${said}`;
  },
  edge(from, to, label, line, { family }) {
    // No line can go to a boundary. An object is a frame too, but one with rows of its own
    const tables = new Set(
      [...family.byId.values()].flatMap(({ parent, told }) =>
        told?.key?.includes('/') === true ? [parent] : [],
      ),
    );
    const isBoundary = [line.from.thing, line.to.thing].some((id) => {
      const end = id === undefined ? undefined : family.byId.get(id);
      return end?.kind === 'shape' && end.container && !tables.has(end.id);
    });
    return isBoundary ? undefined : `${from} ${arrowFor(label, line)} ${to}`;
  },
  isName: (name) => NAME.test(name),
  apart,
  plainer: (text) => apart(text),
};
