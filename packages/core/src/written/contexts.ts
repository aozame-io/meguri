/** Reads the C4 diagrams of Mermaid: systems, what they are made of, and who uses them. */
import {
  BOUNDARY_LOOK,
  CONTEXT_KINDS,
  isContextKind,
  OUTSIDE,
  RELATION_LOOK,
  wrapped,
} from './contextKinds';
import {
  aliasIn,
  ASIDE,
  BOUNDARY,
  boundarySlots,
  inLines,
  RELATION,
  RELATION_SLOTS,
  RELATION_STYLE_SLOTS,
  slotsOf,
  STYLE,
  STYLE_SLOTS,
  THING,
  valuesIn,
  wordsIn,
} from './contextWords';
import { cannotRead, readLines } from './lines';
import { drafting, type Sketch, type SketchLook } from './sketch';
import { colorIn } from './words';

export const CONTEXT_HEADER = /^C4(?:Context|Container|Component|Dynamic|Deployment)\b/u;
/** The numbers of the relations are drawn in this kind. */
export const DYNAMIC = /^C4Dynamic\b/u;

const FORMS = { Db: 'cylinder', Queue: 'dataStorage' };
const lined = (lines: readonly string[]): string => lines.filter((line) => line !== '').join('\n');
/** The colors that a statement gives, by the names that a look has for them. */
function colorsIn(
  values: ReadonlyMap<string, string>,
  names: Readonly<Record<string, string>>,
): SketchLook {
  const found = Object.entries(names).flatMap(([name, of]) => {
    const color = colorIn(wordsIn(values.get(of)));
    return color === undefined ? [] : [[name, color] as const];
  });
  return Object.fromEntries(found);
}

export function readContexts(text: string): Sketch {
  const draft = drafting();
  const isDynamic = DYNAMIC.test(inLines(text).trimStart());
  /** The boundaries that are open. */
  const open: string[] = [];
  const ends: { readonly at: string; readonly names: readonly string[] }[] = [];
  readLines(inLines(text), [
    [
      THING,
      ({ kind = '', form, ext, inner = '' }) => {
        if (!isContextKind(kind)) return null;
        const { said, look, isMade } = CONTEXT_KINDS[kind];
        const values = valuesIn(inner, slotsOf(isMade));
        const id = aliasIn(values.get('alias'));
        if (id === undefined) return null;
        const made = wordsIn(values.get('techn')).replaceAll('\n', ' ');
        draft.node(id, {
          label: lined([
            wordsIn(values.get('label') ?? id),
            `[${made === '' ? said : `${said}: ${made}`}]`,
            wrapped(wordsIn(values.get('descr'))),
          ]),
          shape: form === 'Db' || form === 'Queue' ? FORMS[form] : 'roundedRectangle',
          // Told twice, it stands where it is told last
          group: open.at(-1),
          look: ext === undefined ? look : OUTSIDE,
        });
        return true;
      },
    ],
    [
      BOUNDARY,
      ({ scope, node, inner = '' }) => {
        const values = valuesIn(inner, boundarySlots(scope, node));
        const id = aliasIn(values.get('alias'));
        if (id === undefined) return null;
        const type = wordsIn(values.get('type'));
        const said = type === '' ? (scope ?? '') : type;
        const title = wordsIn(values.get('label') ?? id).replaceAll('\n', ' ');
        draft.openGroup(id, said === '' ? title : `${title} [${said}]`.trim(), {
          look: BOUNDARY_LOOK,
        });
        open.push(id);
        return true;
      },
    ],
    [
      /^\}$/u,
      () => {
        open.pop();
        return draft.closeGroup() ? true : null;
      },
    ],
    [
      RELATION,
      ({ word = '', way = '', index, inner = '' }) => {
        const slots = index === undefined ? RELATION_SLOTS : ['index', ...RELATION_SLOTS];
        const values = valuesIn(inner, slots);
        const [from, to] = [aliasIn(values.get('from')), aliasIn(values.get('to'))];
        if (from === undefined || to === undefined) return null;
        ends.push({ at: `${word}(${inner})`, names: [from, to] });
        const made = wordsIn(values.get('techn')).replaceAll('\n', ' ');
        const number = isDynamic ? `${String(ends.length)}: ` : '';
        const isBack = way === 'Back';
        draft.edges.push({
          from: isBack ? to : from,
          to: isBack ? from : to,
          label: lined([
            `${number}${wrapped(wordsIn(values.get('label')))}`.trim(),
            made === '' ? '' : `[${made}]`,
          ]),
          start: word === 'BiRel' ? 'classic' : 'none',
          end: 'classic',
          look: RELATION_LOOK,
          isBack: /^(?:Back|U|Up|L|Left)$/u.test(way),
        });
        return true;
      },
    ],
    [
      STYLE,
      ({ what, inner = '' }) => {
        if (what === 'Element') {
          const values = valuesIn(inner, STYLE_SLOTS);
          const id = aliasIn(values.get('alias')) ?? '';
          const look = colorsIn(values, {
            fill: 'bgColor',
            color: 'fontColor',
            stroke: 'borderColor',
          });
          const group = draft.groups.get(id);
          if (draft.nodes.has(id)) draft.node(id, { look });
          else if (group !== undefined)
            draft.groups.set(id, { ...group, look: { ...group.look, ...look } });
          return true;
        }
        const values = valuesIn(inner, RELATION_STYLE_SLOTS);
        const [from, to] = [aliasIn(values.get('from')), aliasIn(values.get('to'))];
        const look = colorsIn(values, { color: 'textColor', stroke: 'lineColor' });
        ends.forEach(({ names }, i) => {
          const edge = draft.edges[i];
          if (edge === undefined || names[0] !== from || names[1] !== to) return;
          draft.edges[i] = { ...edge, look: { ...edge.look, ...look } };
        });
        return true;
      },
    ],
    [ASIDE, () => undefined],
  ]);
  const lost = ends.find(({ names }) =>
    names.some((name) => !draft.nodes.has(name) && !draft.groups.has(name)),
  );
  if (lost !== undefined) {
    const lines = inLines(text).split('\n');
    const at = lines.findIndex((line) => line.replaceAll(/\s+/gu, ' ').trim() === lost.at);
    throw cannotRead(at + 1, lost.at);
  }
  return draft.finish();
}
