/** How the statements of a C4 diagram of Mermaid are written. */
import { plain, type Shape } from '../model';
import { calm, CONTEXT_KINDS, isContextKind, type ContextKind } from './contextKinds';
import {
  aliasIn,
  argumentsIn,
  BOUNDARY,
  boundarySlots,
  cleanContexts,
  RELATION,
  RELATION_SLOTS,
  slotsOf,
  STATEMENT,
  THING,
  valuesIn,
  wordsIn,
} from './contextWords';
import type { Tongue } from './drawn';
import type { Grammar, Parts } from './lineGrammar';
import { quoted, type SaidEdge, type SaidGroup, type SaidNode } from './saying';

/** A text in quotes, which can be empty here. */
const inQuotes = (text: string): string => (text === '' ? '""' : quoted(text));
export const nameIn = (id: string): string =>
  /^[\p{L}\p{N}_][\p{L}\p{N}_.-]*$/u.test(id) ? id : `"${id}"`;

type Box = { kind: ContextKind; name: string; made: string; about: string };
const KIND_LINE = /^\[(?<said>[^:\]]+?)(?: ?: ?(?<made>.*))?\]$/u;
/** Which kind a line in square brackets says that a thing is, and what it is made with. */
function kindIn(line: string): Pick<Box, 'kind' | 'made'> | undefined {
  const { said = '', made = '' } = KIND_LINE.exec(line)?.groups ?? {};
  const [kind] = Object.entries(CONTEXT_KINDS).find(([, one]) => one.said === said) ?? [];
  return kind === undefined || !isContextKind(kind) ? undefined : { kind, made: made.trim() };
}
const isPerson = (shape: string): boolean => /actor|person|user/iu.test(shape);
/** What the lines in a box say. One that somebody has drawn has no line for its kind. */
function boxOf(label: string, shape = ''): Box {
  const lines = label.split('\n');
  const at = lines.findIndex((line) => kindIn(line) !== undefined);
  const { kind, made } = kindIn(lines[at] ?? '') ?? {
    kind: isPerson(shape) ? 'Person' : 'System',
    made: '',
  };
  const [name, about] =
    at === -1 ? [lines.slice(0, 1), lines.slice(1)] : [lines.slice(0, at), lines.slice(at + 1)];
  return { kind, made, name: name.join('\n'), about: calm(about.join('\n')) };
}
function boxed({ kind, made, name, about }: Box): string {
  const { said } = CONTEXT_KINDS[kind];
  return `${name}\n[${made === '' ? said : `${said}: ${made}`}]\n${about}`;
}
const LINE = /^(?<label>[\s\S]*?)(?:(?:^|\n)\[(?<made>[^\n]*)\])?$/u;
function lineOf(label: string): { said: string; made: string } {
  const { label: said = '', made = '' } = LINE.exec(label)?.groups ?? {};
  return { said: calm(said), made: made.trim() };
}

const FORMS = new Map([
  ['cylinder', 'Db'],
  ['dataStorage', 'Queue'],
]);
/** Nobody is a database, whatever the form is. */
const shapeOf = ({ shape, text }: Shape): string =>
  FORMS.has(shape) && boxOf(plain(text)).kind !== 'Person' ? shape : 'roundedRectangle';

export const contextTongue = (isDynamic: boolean): Tongue => ({
  isTight: true,
  shapeOf,
  headOf: (key) => (key === 'none' ? 'none' : 'classic'),
  leastHead: 'classic',
  titled: (label, { shape }) => ({ kind: undefined, label: boxed(boxOf(label, shape)) }),
  boxed: (label) => label.replaceAll('\n', ' '),
  lined(label) {
    const { said, made } = lineOf(isDynamic ? label.replace(/^\d+:\s*/u, '') : label);
    return [said, made === '' ? '' : `[${made}]`].filter((line) => line !== '').join('\n');
  },
  // Names here are never what a thing says: that is in quotes beside them
  isName: () => false,
});

/**
 * The arguments of a statement with others in its first places. What stays the same keeps its letters, and all behind
 * them stays. `was` has the names that the places had before.
 */
function refilled(
  inner: string,
  was: readonly string[],
  slots: readonly string[],
  next: Readonly<Record<string, string>>,
): string {
  const all = argumentsIn(inner).slice(0, was.length);
  const values = valuesIn(inner, was);
  const kept = (name: string, said: string): string => {
    const raw = values.get(name);
    const isSame = raw !== undefined && [wordsIn(raw), calm(wordsIn(raw))].includes(said);
    return isSame ? raw : inQuotes(said);
  };
  const front = Object.entries(next).filter(([name]) => slots.includes(name));
  const first = front.map(([name, said]) =>
    name === 'alias' || name === 'from' || name === 'to'
      ? aliasIn(values.get(name)) === said
        ? (values.get(name) ?? '')
        : nameIn(said)
      : kept(name, said),
  );
  // Those with no place of their own are told by their names
  const named = Object.entries(next).flatMap(([name, said]) =>
    slots.includes(name) || said === '' ? [] : [`$${name}=${kept(name, said)}`],
  );
  const isStill =
    was.length === slots.length &&
    all.slice(0, first.length).every(({ name }) => name === undefined);
  const rest = isStill
    ? all
        .slice(first.length)
        .filter(({ name = '' }) => !Object.hasOwn(next, name))
        .map(({ name, raw }) => (name === undefined ? raw : `$${name}=${raw}`))
    : [...values]
        .filter(([name, raw]) => !Object.hasOwn(next, name) && aliasIn(raw) !== undefined)
        .map(([name, raw]) => `$${name}=${raw.startsWith('"') ? raw : `"${raw}"`}`);
  const others = [...rest, ...named];
  // Nothing has to be said of an empty one at the end, but the name and the title have to be there
  const least = others.length > 0 ? first.length : slots.includes('from') ? 3 : 2;
  const last = Math.max(least, first.findLastIndex((raw) => raw !== '""') + 1);
  return [...first.slice(0, last), ...others].join(', ');
}

const isMadeIn = (kind = ''): boolean => isContextKind(kind) && CONTEXT_KINDS[kind].isMade;
function node(id: string, { label, shape }: SaidNode, old: Parts = {}): string {
  const { kind, made, name, about } = boxOf(label);
  const { isMade } = CONTEXT_KINDS[kind];
  const form = kind === 'Person' ? '' : (FORMS.get(shape) ?? '');
  const said = { alias: id, label: name, techn: made, descr: about };
  const inner = refilled(old['inner'] ?? '', slotsOf(isMadeIn(old['kind'])), slotsOf(isMade), said);
  return `${kind}${form}${old['ext'] ?? ''}(${inner})`;
}
const SCOPES = new Set(['Enterprise', 'System', 'Container']);
function group(id: string, { label }: SaidGroup, old?: Parts): string {
  const { title = '', type = '' } =
    /^(?<title>.*?)(?: ?\[(?<type>[^[\]]*)\])?$/su.exec(label)?.groups ?? {};
  const [scope, deployment, inner = ''] = [old?.['scope'], old?.['node'], old?.['inner']];
  const was = boundarySlots(scope, deployment);
  if (deployment !== undefined) {
    const said = { alias: id, label: title, type };
    return `${old?.['word'] ?? ''}(${refilled(inner, was, was, said)}) {`;
  }
  const own = SCOPES.has(type) && (old === undefined || scope !== undefined) ? type : undefined;
  const slots = boundarySlots(own, undefined);
  const said = own === undefined ? { alias: id, label: title, type } : { alias: id, label: title };
  return `${own === undefined ? '' : `${own}_`}Boundary(${refilled(inner, was, slots, said)}) {`;
}
function edge({ from, to, label, start }: SaidEdge, old: Parts = {}, was?: SaidEdge): string {
  const isSame = was?.start === start;
  const word = isSame ? (old['word'] ?? 'Rel') : start === 'none' ? 'Rel' : 'BiRel';
  const { said, made } = lineOf(label);
  const isBack = word === 'Rel_Back';
  const all = {
    from: isBack ? to : from,
    to: isBack ? from : to,
    label: said,
    techn: made,
  };
  const { index, inner = '' } = old;
  const slots = index === undefined ? RELATION_SLOTS : ['index', ...RELATION_SLOTS];
  if (word !== 'RelIndex') return `${word}(${refilled(inner, slots, RELATION_SLOTS, all)})`;
  const [number] = argumentsIn(inner);
  const others = argumentsIn(inner)
    .slice(1)
    .map(({ name, raw }) => (name === undefined ? raw : `$${name}=${raw}`))
    .join(', ');
  return `${word}(${number?.raw ?? '1'}, ${refilled(others, RELATION_SLOTS, RELATION_SLOTS, all)})`;
}

export const CONTEXT_GRAMMAR: Grammar = {
  clean: cleanContexts,
  whole: STATEMENT,
  read(said) {
    if (said === '}') return { kind: 'end' };
    const thing = THING.exec(said);
    const box = thing ?? BOUNDARY.exec(said);
    if (box !== null) {
      const { kind = '', scope, node: of, inner = '' } = box.groups ?? {};
      const slots = thing === null ? boundarySlots(scope, of) : slotsOf(isMadeIn(kind));
      const id = aliasIn(valuesIn(inner, slots).get('alias'));
      return thing === null
        ? { kind: 'open', id, found: box }
        : { kind: 'node', id, found: box, tells: true };
    }
    const line = RELATION.exec(said);
    return line === null ? { kind: 'other' } : { kind: 'edge', found: line };
  },
  token: nameIn,
  idOf: (name) => aliasIn(name) ?? name,
  edge,
  isPlain: () => false,
  node,
  // One that is told twice stays so: the last one counts
  bare: (id, old = {}) =>
    old['inner'] === undefined
      ? `System(${nameIn(id)}, "")`
      : `${old['kind'] ?? ''}${old['form'] ?? ''}${old['ext'] ?? ''}(${old['inner']})`,
  group,
  close: '}',
  standard: () => undefined,
  hasDashes: false,
  hasFreeLines: true,
};
