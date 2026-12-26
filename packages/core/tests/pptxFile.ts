/** Reads the PowerPoint files that the tests write, as another program does: from the list of what is in them. */
import { expect } from 'bun:test';

import { guessed } from '../src/draw/text';
import { elementsOf, parseXml, textIn, type XmlElement } from '../src/file/xml';
import type { Diagram } from '../src/model';
import { drawPptx, type PptxOptions } from '../src/pptx/drawPptx';
import { readZip, type Zip } from '../src/visio/zip';

export type Opened = {
  readonly zip: Zip;
  /** The outermost element of a file in it. */
  readonly xml: (name: string) => Promise<XmlElement>;
  /** What that file leads to: by the name of the relation. */
  readonly relations: (name: string) => Promise<Map<string, Relation>>;
};
type Relation = {
  readonly kind: string;
  readonly target: string;
  readonly mode: string | undefined;
};

export async function opened(diagram: Diagram, options: PptxOptions = {}): Promise<Opened> {
  const file = await drawPptx(diagram, { measure: guessed, ...options });
  const zip = readZip(new Uint8Array(await file.arrayBuffer()));
  const xml = async (name: string): Promise<XmlElement> => {
    const bytes = await zip.read(name);
    if (bytes === undefined) throw new Error(`no ${name}`);
    return parseXml(new TextDecoder().decode(bytes));
  };
  const relations = async (name: string): Promise<Map<string, Relation>> => {
    const slash = name.lastIndexOf('/') + 1;
    const rels = await xml(`${name.slice(0, slash)}_rels/${name.slice(slash)}.rels`);
    return new Map(
      elementsOf(rels).map(({ attrs }) => [
        attrs['Id'] ?? '',
        {
          kind: attrs['Type']?.split('/').at(-1) ?? '',
          target: attrs['Target'] ?? '',
          mode: attrs['TargetMode'],
        },
      ]),
    );
  };
  return { zip, xml, relations };
}
export async function slideOf(
  diagram: Diagram,
  at = 1,
  options: PptxOptions = {},
): Promise<XmlElement> {
  const { xml } = await opened(diagram, options);
  return xml(`ppt/slides/slide${String(at)}.xml`);
}

/** All elements of that name, however deep. */
export function every(of: XmlElement, name: string): XmlElement[] {
  const inside = elementsOf(of).flatMap((child) => every(child, name));
  return of.name === name ? [of, ...inside] : inside;
}
export function only(of: XmlElement, name: string): XmlElement {
  const found = every(of, name);
  expect(found.map((one) => one.name)).toEqual([name]);
  return found[0] ?? of;
}
/** The shape, line or picture that is called that. */
export function called(slide: XmlElement, name: string): XmlElement {
  const kinds = ['p:sp', 'p:cxnSp', 'p:pic', 'p:grpSp', 'p:graphicFrame'];
  const found = kinds
    .flatMap((kind) => every(slide, kind))
    .find((one) => every(one, 'p:cNvPr')[0]?.attrs['name'] === name);
  if (found === undefined) throw new Error(`nothing is called ${name}`);
  return found;
}
/** The lines of the text in an element. */
export const linesIn = (of: XmlElement): string[] =>
  every(of, 'a:p').map((line) => every(line, 'a:t').map(textIn).join(''));

/** Where one file in the archive leads, from the folder of another. */
const resolved = (from: string, target: string): string =>
  new URL(target, `http://x/${from}`).pathname.slice(1);
/**
 * Checks what every reader of such a file relies on: all that is named is there, everything has a type, and no two
 * things of a slide share a number.
 */
export async function expectSound({ zip, xml, relations }: Opened): Promise<void> {
  const types = await xml('[Content_Types].xml');
  const typed = new Set(
    elementsOf(types, 'Override').map(({ attrs }) => attrs['PartName']?.slice(1) ?? ''),
  );
  const endings = new Set(elementsOf(types, 'Default').map(({ attrs }) => attrs['Extension']));
  const seen = new Set<string>();
  const visit = async (name: string): Promise<void> => {
    if (seen.has(name)) return;
    seen.add(name);
    expect(await zip.read(name)).toBeDefined();
    const isXml = name.endsWith('.xml');
    expect(isXml ? typed.has(name) : endings.has(name.split('.').at(-1))).toBe(true);
    if (!isXml || name.includes('/theme/')) return;
    const file = await xml(name);
    const known = await relations(name);
    const used = [...new Set(attrsIn(file, /^r:(?:id|embed)$/u))];
    used.forEach((id) => {
      expect(known.has(id)).toBe(true);
    });
    const ids = every(file, 'p:cNvPr').map(({ attrs }) => attrs['id']);
    expect(new Set(ids).size).toBe(ids.length);
    const next = [...known.values()].filter(({ mode }) => mode !== 'External');
    await Promise.all(next.map(({ target }) => visit(resolved(name, target))));
  };
  const outer = await xml('_rels/.rels');
  await Promise.all(elementsOf(outer).map(({ attrs }) => visit(attrs['Target'] ?? '')));
  // Nothing lies in it that nobody leads to
  expect([...typed].filter((name) => !seen.has(name))).toEqual([]);
}
const attrsIn = (of: XmlElement, name: RegExp): string[] => [
  ...Object.entries(of.attrs).flatMap(([key, value]) => (name.test(key) ? [value] : [])),
  ...elementsOf(of).flatMap((child) => attrsIn(child, name)),
];
