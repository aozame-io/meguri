/**
 * Reads and writes XML. Our own, and small, because a drawing is also read where there is no `DOMParser` (on a
 * server, in a script), and because a file from anybody must not be able to define entities: only the five of
 * XML and numbers are known.
 */
import { FORBIDDEN } from '../canvas/marks';

export type XmlElement = {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
};
export type XmlNode = XmlElement | string;

export const el = (
  name: string,
  attrs: Record<string, string>,
  children: readonly XmlNode[] = [],
): XmlElement => ({ name, attrs, children });

const NAMED: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** A character by its number, or nothing for a number that is none. */
function charOf(code: string): string | undefined {
  const value = /^[xX]/u.test(code)
    ? Number.parseInt(code.slice(1), 16)
    : Number.parseInt(code, 10);
  if (!Number.isFinite(value) || value <= 0 || value > 0x10_ff_ff) return undefined;
  return value >= 0xd8_00 && value <= 0xdf_ff ? undefined : String.fromCodePoint(value);
}

/** The text with its `&…;` read. What is no entity stays as it is written. */
export const decoded = (text: string, named: Readonly<Record<string, string>> = NAMED): string =>
  text.includes('&')
    ? text.replaceAll(/&(?:#(?<code>[xX]?[\dA-Fa-f]+)|(?<name>\w+));/gu, (all, code, name) => {
        if (typeof code === 'string') return charOf(code) ?? all;
        return typeof name === 'string' && Object.hasOwn(named, name) ? (named[name] ?? all) : all;
      })
    : text;

const TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[(?<data>[\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/(?<close>[^\s>]+)\s*>|<(?<open>[^\s/>]+)(?<attrs>(?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(?<empty>\/?)>|(?<text>[^<]+)|(?<bad><)/gu;
const ATTR = /(?<name>[^\s=]+)\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)')/gu;

type Open = { name: string; attrs: Record<string, string>; children: XmlNode[] };

export class XmlError extends Error {
  override name = 'XmlError';
}

const BREAKS = /\r\n|[\n\r\t]/gu;
function attrsOf(text: string): Record<string, string> {
  if (text === '') return {};
  const found: [string, string][] = [];
  // By the numbers of the groups, as an object of their names for every attribute takes longer than all else here
  // oxlint-disable-next-line no-restricted-syntax -- runs for every element of a file
  for (const [, name = '', double, single = ''] of text.matchAll(ATTR))
    // A line break counts as a space here, unless it is written as a number
    found.push([name, decoded((double ?? single).replaceAll(BREAKS, ' '))]);
  // Not by assignment: a file may name an attribute `__proto__`
  return Object.fromEntries(found);
}

/**
 * The outermost element of the text. Throws an `XmlError` when the text is no XML. Signs that XML forbids are passed over,
 * as they could stand in a name, which is written again as it is.
 */
export function parseXml(text: string): XmlElement {
  const top: Open = { name: '', attrs: {}, children: [] };
  const open: Open[] = [top];
  // oxlint-disable-next-line no-restricted-syntax -- runs for every sign and text of a file
  for (const { groups = {} } of text.replaceAll(FORBIDDEN, '').matchAll(TOKEN)) {
    const at = open.at(-1) ?? top;
    if (groups['bad'] !== undefined) throw new XmlError('a "<" that begins nothing');
    if (groups['text'] !== undefined) at.children.push(decoded(groups['text']));
    else if (groups['data'] !== undefined) at.children.push(groups['data']);
    else if (groups['open'] !== undefined) {
      const element: Open = {
        name: groups['open'],
        attrs: attrsOf(groups['attrs'] ?? ''),
        children: [],
      };
      at.children.push(element);
      if (groups['empty'] !== '/') open.push(element);
    } else if (groups['close'] !== undefined) {
      if (at === top || at.name !== groups['close'])
        throw new XmlError(`</${groups['close']}> closes nothing`);
      open.pop();
    }
  }
  if (open.length > 1) throw new XmlError(`<${open.at(-1)?.name ?? ''}> is not closed`);
  const root = top.children.find((node) => typeof node !== 'string');
  if (root === undefined) throw new XmlError('no element');
  return root;
}

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\n': '&#xa;',
  '\r': '&#xd;',
  '\t': '&#x9;',
};
const inAttr = (text: string): string =>
  text.replaceAll(FORBIDDEN, '').replaceAll(/[&<>"\n\r\t]/gu, (char) => ESCAPES[char] ?? char);
const inText = (text: string): string =>
  text.replaceAll(FORBIDDEN, '').replaceAll(/[&<>\r]/gu, (char) => ESCAPES[char] ?? char);

export function writeXml(node: XmlNode): string {
  if (typeof node === 'string') return inText(node);
  const attrs = Object.entries(node.attrs)
    .map(([name, value]) => ` ${name}="${inAttr(value)}"`)
    .join('');
  const inside = node.children.map(writeXml).join('');
  return inside === ''
    ? `<${node.name}${attrs}/>`
    : `<${node.name}${attrs}>${inside}</${node.name}>`;
}

export const elementsOf = (element: XmlElement, name?: string): XmlElement[] =>
  element.children.filter(
    (node): node is XmlElement =>
      typeof node !== 'string' && (name === undefined || node.name === name),
  );
export const textIn = (element: XmlElement): string =>
  element.children.map((node) => (typeof node === 'string' ? node : textIn(node))).join('');

/** The element with some attributes set, and those that are `undefined` taken away. */
export const withAttrs = (
  element: XmlElement,
  attrs: Readonly<Record<string, string | undefined>>,
): XmlElement => ({
  ...element,
  attrs: Object.fromEntries(
    Object.entries({ ...element.attrs, ...attrs }).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  ),
});

/** The outermost cell of a page with an attribute of the page. A cell alone gets an `object` around it for that. */
export function onOutermost(
  element: XmlElement,
  name: string,
  text: string | undefined,
): XmlElement {
  if (element.name !== 'mxCell') return withAttrs(element, { [name]: text });
  if (text === undefined) return element;
  const { id = '0', value = '' } = element.attrs;
  const inside = withAttrs(element, { id: undefined, value: undefined });
  return el('object', { label: value, [name]: text, id }, [inside]);
}

/** The same elements with one of them changed, which comes first when it was not among them. */
export const replaced = (
  all: readonly XmlElement[],
  before: XmlElement | undefined,
  now: XmlElement,
): XmlElement[] =>
  before !== undefined && all.includes(before)
    ? all.map((one) => (one === before ? now : one))
    : [now, ...all];
