/** How the parts of a flowchart of Mermaid are written: a name with its form and text, and the signs of a line. */
import type { Tongue } from './drawn';
import { BRACKETS, mermaidName } from './flowForms';
import type { Link, Mention } from './flowItems';
import { PROP } from './flowText';
import { quoted, written, type SaidEdge, type SaidNode } from './saying';

const FORMS = new Set(BRACKETS.map(({ shape }) => shape));
export const FLOW_TONGUE: Tongue = {
  shapeOf({ shape, look }) {
    if (shape === 'rectangle' && look.rounded) return 'roundedRectangle';
    if (shape === 'ellipse') return 'circle';
    return FORMS.has(shape) || mermaidName(shape) !== undefined ? shape : 'rectangle';
  },
  headOf(key) {
    if (key === 'none' || key === 'cross') return key;
    return key.startsWith('oval') ? 'oval' : 'classic';
  },
};

/** What is written behind a name for its form and text, as near as can be to what stood there. */
export function dressed(
  node: SaidNode,
  was: SaidNode | undefined,
  mention: Mention | undefined,
): string {
  const { label, shape, flipped } = node;
  const dress = mention?.dress ?? '';
  const isSame = was?.shape === shape && was.flipped === flipped;
  // `["Text"]@{ shape: doc }`: each says its part
  const { form = '', props = '' } =
    /^(?<form>[^@].*?)(?<props>@\{[\s\S]*\})$/su.exec(dress)?.groups ?? {};
  if (props !== '') {
    const own = { ...node, shape: 'rectangle', flipped: false };
    const isBox =
      form.startsWith('[') &&
      BRACKETS.every((one) => one.open.length < 2 || !form.startsWith(one.open));
    const text = isBox
      ? dressed(own, own, { id: '', dress: form, wears: '' })
      : `[${written(label)}]`;
    const values = isSame
      ? props
      : dressed(
          { ...node, label: '' },
          { ...node, label: '', shape: '' },
          { id: '', dress: props, wears: '' },
        );
    return `${text}${values}`;
  }
  if (dress.startsWith('@{')) {
    const values = new Map(
      [...dress.slice(2, -1).matchAll(PROP)].map(({ groups }) => [
        groups?.['key'] ?? '',
        groups?.['value']?.trim() ?? '',
      ]),
    );
    if (was?.label !== label) values.set('label', `"${written(label).replaceAll('"', '')}"`);
    if (!isSame) values.set('shape', mermaidName(shape) ?? 'rect');
    return `@{ ${[...values].map(([key, value]) => `${key}: ${value}`).join(', ')} }`;
  }
  const own = BRACKETS.find(({ open, close }) => dress.startsWith(open) && dress.endsWith(close));
  const inner = own === undefined ? '' : dress.slice(own.open.length, -own.close.length);
  const text = written(label, inner);
  if (isSame && own !== undefined) return `${own.open}${text}${own.close}`;
  const bracket = BRACKETS.find((one) => one.shape === shape && one.flipped === flipped);
  if (bracket !== undefined) return `${bracket.open}${text}${bracket.close}`;
  const name = mermaidName(shape);
  return name === undefined
    ? `[${text}]`
    : `@{ shape: ${name}, label: "${written(label).replaceAll('"', '')}" }`;
}

const HEADS: Readonly<Record<string, string>> = { oval: 'o', cross: 'x', classic: '>' };
export function linkFor({ label, start, end, look }: SaidEdge): string {
  const head = HEADS[end];
  const tail = start === 'none' ? '' : end === 'classic' ? '<' : (head ?? '');
  const line = look.isDashed
    ? `-.-${head ?? ''}`
    : look.strokeWidth === THICK
      ? `==${head ?? '='}`
      : `--${head ?? '-'}`;
  return `${tail}${line}${label === '' ? '' : `|${written(label)}|`}`;
}
/** The width that `==>` has. */
export const THICK = 3;
export function linkText(link: Link, edge: SaidEdge, was: SaidEdge): string {
  const [thick, wasThick] = [edge, was].map(({ look }) => look.strokeWidth === THICK);
  if (
    edge.start !== was.start ||
    edge.end !== was.end ||
    edge.look.isDashed !== was.look.isDashed ||
    (thick !== wasThick && !edge.look.isDashed)
  )
    return linkFor(edge);
  if (edge.label === was.label) return link.raw;
  // Without a text it needs no signs for one
  if (edge.label === '' || link.text === '')
    return link.text === '' && !link.raw.includes('|')
      ? `${link.raw}|${written(edge.label)}|`
      : linkFor(edge);
  const { raw, text, textAt } = link;
  const isPiped = raw.endsWith('|');
  // Two of these signs end a text without quotes
  const isOpen = !isPiped && /--|==|-\./u.test(edge.label);
  const next = isOpen ? quoted(edge.label) : written(edge.label, text);
  return `${raw.slice(0, textAt)}${isPiped ? next : ` ${next} `}${raw.slice(textAt + text.length)}`;
}
