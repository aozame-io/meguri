/** The elements of a page before they are written, and how they are written: one below the other, with what lies in them further in. */
import { svgText } from '../canvas/marks';

export type Element = {
  readonly tag: string;
  /** `true` for one that is only there, such as `hidden`. */
  readonly attrs: Readonly<Record<string, string | true | undefined>>;
  /** What it says, written as HTML. It comes before what lies in it. */
  readonly words?: string | undefined;
  readonly children?: readonly Element[] | undefined;
};

/** These have no end tag. */
const EMPTY = new Set(['img']);

export function writeElement(of: Element, depth: number): string {
  const { tag, attrs, words = '', children = [] } = of;
  const inset = '  '.repeat(depth);
  const said = Object.entries(attrs)
    .flatMap(([name, value]) =>
      value === undefined ? [] : [value === true ? ` ${name}` : ` ${name}="${svgText(value)}"`],
    )
    .join('');
  const open = `${inset}<${tag}${said}>`;
  if (EMPTY.has(tag)) return open;
  if (children.length === 0) return `${open}${words}</${tag}>`;
  return [
    open,
    ...(words === '' ? [] : [`${inset}  ${words}`]),
    ...children.map((child) => writeElement(child, depth + 1)),
    `${inset}</${tag}>`,
  ].join('\n');
}
