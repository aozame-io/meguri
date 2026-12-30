/** How the statements of a state diagram of Mermaid are written. */
import { NO_THING } from '../brands';
import { newShape } from '../file/fresh';
import type { Shape } from '../model';
import { lookOf, type Tongue } from './drawn';
import type { Grammar, Parts } from './lineGrammar';
import { quoted, spelledOpen, type SaidEdge, type SaidLook, type SaidNode } from './saying';
import {
  BLACK,
  cleanStates,
  EDGE,
  joined,
  NAMED,
  NOTE,
  NOTE_OF,
  OPEN,
  PLAIN,
  STATE,
} from './states';

const BOX = { x: 0, y: 0, width: 100, height: 30 };
const standardOf = (shape: string): SaidLook => lookOf(newShape(shape, NO_THING, BOX));
const LOOKS = new Map(
  ['roundedRectangle', 'rhombus', 'rectangle'].map((shape) => [
    shape,
    shape === 'rectangle' ? { ...standardOf(shape), ...BLACK } : standardOf(shape),
  ]),
);

const isEmpty = (shape: Shape): boolean => shape.text.every(({ text }) => text.trim() === '');
/** The form of a state that a text has a sign for. */
function shapeOf(shape: Shape): string {
  if (shape.shape === 'note') return 'note';
  if (!isEmpty(shape)) return 'roundedRectangle';
  if (shape.shape === 'rhombus') return 'rhombus';
  return shape.look.fill === BLACK.fill ? 'rectangle' : 'roundedRectangle';
}
const DOT = { ellipse: 20, doubleEllipse: 20 } as const;

export const STATE_TONGUE: Tongue = {
  isTight: true,
  shapeOf,
  headOf: (key) => (key === 'none' ? 'none' : 'classic'),
  onlyHead: 'classic',
  notes: 'joined',
  isDot: (shape) =>
    Object.hasOwn(DOT, shape.shape) &&
    isEmpty(shape) &&
    Math.max(shape.box.width, shape.box.height) <= 30,
  isName: (text) =>
    /^[\p{L}_][\p{L}\p{N}_]*$/u.test(text) &&
    !/^(?:state|note|direction|end|class|classDef|style|as|hide|scale|click|title|accTitle|accDescr|default|left|right|of)$/iu.test(
      text,
    ),
};

/** What a line calls the end of it: a dot has no name of its own. */
const endOf = (id: string): string => (/^(?:start|end) of /u.test(id) ? '[*]' : id);
const worn = (name: string | undefined): string => (name === undefined ? '' : `:::${name}`);
const signed = (label: string): string => spelledOpen(label, /[:;]/gu);

function edge({ from, to, label }: SaidEdge, old: Parts = {}, was?: SaidEdge): string {
  const said = was?.label === label ? old['label']?.trim() : signed(label);
  const ends = `${endOf(from)}${worn(old['fromWorn'])} --> ${endOf(to)}${worn(old['toWorn'])}`;
  return `${ends}${said === undefined || said === '' ? '' : ` : ${said}`}`;
}
function node(id: string, { label, shape }: SaidNode, old: Parts = {}): string {
  const name = `${id}${worn(old['worn'])}`;
  if (shape === 'rhombus') return `state ${id} <<choice>>`;
  if (shape === 'rectangle') return `state ${id} <<${old['sign'] ?? 'fork'}>>`;
  if (label === id) return name;
  return old['label'] === undefined || label === ''
    ? `state ${quoted(label)} as ${name}`
    : `${name} : ${signed(label)}`;
}

export const STATE_GRAMMAR: Grammar = {
  clean: cleanStates,
  whole: NOTE,
  read(text) {
    const said = joined(text).trim();
    if (
      /^(?:direction|classDef|class|style|accTitle|accDescr|title|hide|scale|click)\b/u.test(said)
    )
      return { kind: 'other' };
    if (said === '}') return { kind: 'end' };
    if (said === '--') return { kind: 'part' };
    const line = EDGE.exec(said);
    if (line !== null) return { kind: 'edge', found: line, names: ['from', 'to'] };
    const group = OPEN.exec(said);
    if (group !== null)
      return { kind: 'open', id: group.groups?.['id'], found: group, names: ['id'] };
    const note = NOTE_OF.exec(said);
    if (note !== null) return { kind: 'note', id: note.groups?.['of'], found: note, names: ['of'] };
    const found = NAMED.exec(said) ?? STATE.exec(said) ?? PLAIN.exec(said);
    if (found === null) return { kind: 'other' };
    const { id, quoted: title, sign, label } = found.groups ?? {};
    return {
      kind: 'node',
      id,
      found,
      names: ['id'],
      tells: (title ?? sign ?? label) !== undefined,
    };
  },
  token: (id) => id,
  idOf: (name) => name,
  edge,
  isPlain: (id, { label, shape }) => label === id && shape === 'roundedRectangle',
  node,
  bare: (id, old = {}) => `${id}${worn(old['worn'])}`,
  note: ({ label, of = '' }, old = {}) =>
    `note ${old['side'] ?? 'right'} of ${of} : ${signed(label)}`,
  group: (id, { label }) => `state ${label === id ? '' : `${quoted(label)} as `}${id} {`,
  close: '}',
  between: '--',
  homeOf({ from, to }) {
    const [home] = [from, to].flatMap(
      (id) => /^(?:start|end) of (?<home>.+)$/u.exec(id)?.groups?.['home'] ?? [],
    );
    return home;
  },
  standard: ({ shape }) => LOOKS.get(shape),
  hasDashes: false,
};
