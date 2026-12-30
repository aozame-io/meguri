/** The statements of the C4 diagrams of Mermaid: `Person(user, "Customer", "Buys things")`. */
import { bare } from './lines';
import { labelOf } from './words';

/** What stands between the brackets, over several lines where a text in quotes goes on there. */
const INNER = String.raw`\((?<inner>(?:"[^"]*"|[^")\n])*)\)`;
export const THING = new RegExp(
  String.raw`^\s*(?<kind>Person|System|Container|Component)(?<form>Db|Queue)?(?<ext>_Ext)?${INNER}$`,
  'u',
);
export const BOUNDARY = new RegExp(
  String.raw`^\s*(?<word>(?:(?<scope>Enterprise|System|Container)_)?Boundary|(?<node>Deployment_Node|Node(?:_[LR])?))${INNER}\s*\{$`,
  'u',
);
export const RELATION = new RegExp(
  String.raw`^\s*(?<word>BiRel|Rel(?:_(?<way>Back|[UDLR]|Up|Down|Left|Right))?|(?<index>RelIndex))${INNER}$`,
  'u',
);
export const STYLE = new RegExp(String.raw`^\s*Update(?<what>Element|Rel)Style${INNER}$`, 'u');
/** They say nothing that is drawn here. */
export const ASIDE =
  /^(?:(?:title|direction|accDescription)(?:\s|$)|accTitle\b|accDescr\b|UpdateLayoutConfig\()/u;
/** A statement with brackets, with the end of its line. */
export const STATEMENT = new RegExp(
  String.raw`^[^\S\n]*[A-Za-z]\w*${INNER.replace('?<inner>', '')}(?:\s*\{)?`,
  'gmu',
);

const blankOf = (text: string): string => text.replaceAll(/[^\n]/gu, ' ');
const REMARK = /(?<=^[^\S\n]*[^\s"%][^"%\n]*(?:"[^"]*"[^"%\n]*)*)%%[^\n]*/gmu;
/** The text with spaces for all that is not read. */
export const cleanContexts = (text: string): string =>
  bare(text)
    .replaceAll(/^[^\S\n]*accDescr\s*\{[^}]*\}/gmu, blankOf)
    .replaceAll(REMARK, blankOf);
/** Each statement in one line, and all lines where they were. */
export const inLines = (text: string): string =>
  cleanContexts(text).replaceAll(STATEMENT, (all) => {
    const parts = all.split('\n');
    return `${parts.join(' ')}${'\n'.repeat(Math.max(0, parts.length - 1))}`;
  });

/** `raw` is as it was written, with its quotes. */
export type Argument = { readonly name: string | undefined; readonly raw: string };
const ARGUMENT =
  /,(?<empty>,)|,|\s*(?<quoted>"[^"]*")|\s*\$(?<name>[^=",]*)=\s*(?<value>"[^"]*")|(?<bare>[^,\n]+)/gu;
/** Two commas side by side have an empty one between them, and count as one: so does Mermaid. */
export const argumentsIn = (inner: string): Argument[] =>
  [...inner.matchAll(ARGUMENT)].flatMap(({ groups = {} }): Argument[] => {
    const { empty, quoted, name, value, bare: open } = groups;
    if (empty !== undefined) return [{ name: undefined, raw: '""' }];
    const raw = quoted ?? value ?? open?.trim();
    return raw === undefined ? [] : [{ name: name?.trim(), raw }];
  });

const THING_SLOTS = ['alias', 'label', 'descr', 'sprite', 'tags', 'link'] as const;
const MADE_SLOTS = ['alias', 'label', 'techn', 'descr', 'sprite', 'tags', 'link'] as const;
const BOUNDARY_SLOTS = ['alias', 'label', 'type', 'tags', 'link'] as const;
const SCOPE_SLOTS = ['alias', 'label', 'tags', 'link'] as const;
const NODE_SLOTS = ['alias', 'label', 'type', 'descr', 'none', 'tags', 'link'] as const;
export const RELATION_SLOTS = ['from', 'to', 'label', 'techn', 'descr', 'sprite', 'tags', 'link'];
export const STYLE_SLOTS = ['alias', 'bgColor', 'fontColor', 'borderColor', 'shadowing', 'shape'];
export const RELATION_STYLE_SLOTS = ['from', 'to', 'textColor', 'lineColor'];

/** What a statement says, by the names that its places have. A name in a place tells another one. */
export const valuesIn = (inner: string, slots: readonly string[]): ReadonlyMap<string, string> =>
  new Map(
    argumentsIn(inner)
      .slice(0, slots.length)
      .map(({ name, raw }, i) => [name ?? slots[i] ?? '', raw]),
  );
/** A name as other statements have it. */
export const aliasIn = (raw: string | undefined): string | undefined => {
  const name = raw?.replace(/^"(?<inner>[^"]*)"$/u, '$<inner>').trim();
  return name === '' ? undefined : name;
};
export const wordsIn = (raw: string | undefined): string =>
  raw === undefined ? '' : labelOf(raw.replaceAll(/\s*\n\s*/gu, ' '));

export const slotsOf = (isMade: boolean): readonly string[] => (isMade ? MADE_SLOTS : THING_SLOTS);
export const boundarySlots = (
  scope: string | undefined,
  node: string | undefined,
): readonly string[] => {
  if (node !== undefined) return NODE_SLOTS;
  return scope === undefined ? BOUNDARY_SLOTS : SCOPE_SLOTS;
};
