/**
 * A drawing as values: what an SVG element is, before there is one. The same marks are put on the
 * screen (`paint`) and written into a file (`svgText`). A mark is never changed, so one that is the same object as last time
 * is not looked into again: moving one thing among a thousand touches one element.
 */
export type Mark = {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string | number | undefined>>;
  readonly children: readonly (Mark | string)[];
  /** Tells marks of one parent apart, so that an element follows its mark to another place. */
  readonly key?: string | undefined;
};

export const mark = (
  tag: string,
  attrs: Mark['attrs'],
  children: Mark['children'] = [],
  key?: string,
): Mark => ({ tag, attrs, children, key });

/** Short enough to read, exact enough to draw. */
export const tidy = (value: number): number => Math.round(value * 100) / 100 + 0;

/** The same for a part of a length: a hundredth of a wide shape could be seen. */
export const tidyPart = (value: number): number => Math.round(value * 1e4) / 1e4 + 0;

/** What is written for the value of an attribute. */
export const valueText = (value: string | number): string =>
  String(typeof value === 'number' ? tidy(value) : value);

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\n': '&#10;',
  '\t': '&#9;',
  '\r': '&#13;',
};
/** XML cannot hold these characters in any way: a file with one of them is not opened. */
// oxlint-disable-next-line no-control-regex -- the characters that are taken out are control characters
export const FORBIDDEN = /[\u{0}-\u{8}\u{B}\u{C}\u{E}-\u{1F}\u{FFFE}\u{FFFF}]|\p{Surrogate}/gu;
const escaped = (text: string): string =>
  text.replaceAll(FORBIDDEN, '').replaceAll(/[&<>"\n\r\t]/gu, (char) => ESCAPES[char] ?? char);

/** The marks as the text of an SVG file. */
export function svgText(of: Mark | string): string {
  if (typeof of === 'string') return escaped(of);
  const attrs = Object.entries(of.attrs)
    .flatMap(([name, value]) =>
      value === undefined ? [] : [` ${name}="${escaped(valueText(value))}"`],
    )
    .join('');
  const inside = of.children.map(svgText).join('');
  return inside === '' ? `<${of.tag}${attrs}/>` : `<${of.tag}${attrs}>${inside}</${of.tag}>`;
}

const SVG = 'http://www.w3.org/2000/svg';
const XML = 'http://www.w3.org/XML/1998/namespace';
const drawnAs = new WeakMap<Node, Mark | string>();

function make(of: Mark | string, page: Document): ChildNode {
  const node = typeof of === 'string' ? page.createTextNode(of) : page.createElementNS(SVG, of.tag);
  if (typeof of === 'string') drawnAs.set(node, of);
  else paint(node, of);
  return node;
}

/** Whether the element can become the mark, in place of a new one. */
const fits = (node: Node, of: Mark | string): boolean => {
  const before = drawnAs.get(node);
  if (before === undefined || typeof before === 'string' || typeof of === 'string') return false;
  return before.tag === of.tag && before.key === of.key;
};

/** A page whose Content-Security-Policy allows no styles in the attribute still takes them this way. */
function setAttr(element: Element, name: string, value: string): void {
  if (name === 'style' && element instanceof SVGElement) element.style.cssText = value;
  // Without its namespace the browser does not know it, and two spaces would become one, unlike in a file
  else if (name === 'xml:space') element.setAttributeNS(XML, name, value);
  else element.setAttribute(name, value);
}

function setAttrs(element: Element, before: Mark['attrs'], after: Mark['attrs']): void {
  // oxlint-disable-next-line no-restricted-syntax -- runs for every element that is painted again, at each step of a drag
  for (const name of Object.keys(before))
    if (after[name] === undefined) element.removeAttribute(name);
  // oxlint-disable-next-line no-restricted-syntax -- runs for every element that is painted again, at each step of a drag
  for (const [name, value] of Object.entries(after))
    if (value !== undefined && value !== before[name]) setAttr(element, name, valueText(value));
}

/** Makes the element look like the mark, changing only what differs from the mark it had. */
export function paint(element: Node, of: Mark): void {
  if (!(element instanceof Element)) return;
  const before = drawnAs.get(element);
  if (before === of) return;
  setAttrs(element, typeof before === 'object' ? before.attrs : {}, of.attrs);
  drawnAs.set(element, of);
  if (typeof before === 'object' && before.children === of.children) return;
  const keyed = new Map<string, ChildNode>();
  // oxlint-disable-next-line no-restricted-syntax -- runs for every element that is painted again, at each step of a drag
  for (const node of element.childNodes) {
    const was = drawnAs.get(node);
    if (typeof was === 'object' && was.key !== undefined) keyed.set(was.key, node);
  }
  let at: ChildNode | null = element.firstChild;
  // oxlint-disable-next-line no-restricted-syntax -- walks the children beside the marks, for every element that is painted again
  for (const child of of.children) {
    const key = typeof child === 'string' ? undefined : child.key;
    const known = key === undefined ? at : keyed.get(key);
    const reuses = known !== null && known !== undefined && fits(known, child);
    const node = reuses ? known : make(child, element.ownerDocument);
    if (reuses && typeof child !== 'string') paint(node, child);
    if (node === at) at = at.nextSibling;
    else if (at === null) element.append(node);
    else at.before(node);
  }
  // oxlint-disable-next-line no-restricted-syntax -- removes what is left while it goes on to the next
  while (at !== null) {
    const next: ChildNode | null = at.nextSibling;
    at.remove();
    at = next;
  }
}
