/** The slides, layouts and masters of a PowerPoint file, each with what it leads to: pictures, charts and addresses. */
import type { XmlElement } from '../file/xml';
import { ofType, pictureIn, type Parts } from '../visio/parts';
import type { Painter } from './deckLooks';
import type { TextSource } from './deckText';
import { bare, deepIn, into } from './deckXml';

export type DeckPart = {
  readonly name: string;
  readonly root: XmlElement;
  /** The names of the files that it leads to, by the ids that it uses for them. */
  readonly files: ReadonlyMap<string, string>;
  /** The addresses outside of the file. */
  readonly addresses: ReadonlyMap<string, string>;
  /** Pictures as addresses, by those ids. */
  readonly pictures: ReadonlyMap<string, string>;
  /** Charts, and the drawings that were made from a list, by those ids. */
  readonly drawn: ReadonlyMap<string, XmlElement>;
  /** What of a kind it leads to. */
  readonly leads: (kind: string) => string | undefined;
};

export type Loader = (name: string | undefined) => Promise<DeckPart | undefined>;
/** Reads each part once, however many slides go by it. */
export function loader(parts: Parts): Loader {
  const known = new Map<string, Promise<DeckPart | undefined>>();
  const pictures = new Map<string, Promise<string | undefined>>();
  const pictureOf = (name: string): Promise<string | undefined> => {
    const found = pictures.get(name) ?? pictureIn(parts, name);
    pictures.set(name, found);
    return found;
  };
  const xmlOf = async (name: string | undefined): Promise<XmlElement | undefined> => {
    const file = name === undefined ? undefined : await parts.xml(name);
    return file && bare(file);
  };
  /** A list drawn as shapes is kept as data, and that names the drawing. */
  const madeFrom = async (
    data: string,
    files: ReadonlyMap<string, string>,
  ): Promise<XmlElement | undefined> => {
    const [said] = deepIn(await xmlOf(data), 'dataModelExt');
    return xmlOf(files.get(said?.attrs['relId'] ?? ''));
  };
  async function load(name: string): Promise<DeckPart | undefined> {
    const root = await xmlOf(name);
    if (root === undefined) return undefined;
    const [pointers, addresses] = await Promise.all([parts.pointers(name), parts.addresses(name)]);
    const files = new Map([...pointers].map(([id, { to }]) => [id, to]));
    const each = async <T>(
      kind: string,
      read: (file: string) => Promise<T | undefined>,
    ): Promise<[string, T][]> => {
      const all = [...pointers].filter(([, { type }]) => type.endsWith(`/${kind}`));
      const found = await Promise.all(
        all.map(async ([id, { to }]): Promise<[string, T][]> => {
          const one = await read(to);
          return one === undefined ? [] : [[id, one]];
        }),
      );
      return found.flat();
    };
    const [shown, charts, lists] = await Promise.all([
      each('image', pictureOf),
      each('chart', xmlOf),
      each('diagramData', (file) => madeFrom(file, files)),
    ]);
    return {
      name,
      root,
      files,
      addresses,
      pictures: new Map(shown),
      drawn: new Map([...charts, ...lists]),
      leads: (kind) => ofType(pointers, kind)[0],
    };
  }
  return (name) => {
    if (name === undefined) return Promise.resolve(undefined);
    const found = known.get(name) ?? load(name);
    known.set(name, found);
    return found;
  };
}

/** What the things of a slide, or of what lies behind it, are read with. */
export type DeckWork = {
  readonly part: DeckPart;
  readonly painter: Painter;
  readonly theme: TextSource['theme'];
  /** Where places for texts are looked up: the layout and then the master. None for things of those themselves. */
  readonly behind: readonly DeckPart[];
  readonly master: DeckPart | undefined;
  /** How texts look that say nothing of it, for the whole file. */
  readonly usual: XmlElement | undefined;
  /** The looks of tables that the file has. */
  readonly tableStyles: XmlElement | undefined;
  /** Before the ids of its things, so that no two are the same on a page. */
  readonly prefix: string;
  /** The id of the page that a slide becomes, by the name of its file. */
  readonly pageOf: (file: string) => string | undefined;
};
export const treeIn = ({ root }: DeckPart): XmlElement | undefined => into(root, 'cSld', 'spTree');
