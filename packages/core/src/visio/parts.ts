/** The parts of a file of Visio or PowerPoint, and how they point to each other. */
import { elementsOf, parseXml, type XmlElement } from '../file/xml';
import { readZip } from './zip';

/** Where something points to: another part of the file, by its name in the archive. */
type Pointer = { readonly to: string; readonly type: string };
export type Parts = {
  readonly bytes: (name: string) => Promise<Uint8Array<ArrayBuffer> | undefined>;
  readonly xml: (name: string) => Promise<XmlElement | undefined>;
  /** What a part points to, by the ids that it uses for them. */
  readonly pointers: (name: string) => Promise<ReadonlyMap<string, Pointer>>;
  /** The addresses outside of the file that it leads to. */
  readonly addresses: (name: string) => Promise<ReadonlyMap<string, string>>;
};

const textOf = (bytes: Uint8Array): string =>
  new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : bytes[0] === 0xfe ? 'utf-16be' : 'utf8').decode(
    bytes,
  );

/** The name of a part that is given from where another one is. */
function nameFrom(base: string, target: string): string {
  const folder = target.startsWith('/') ? [] : base.split('/').slice(0, -1);
  target.split('/').forEach((step) => {
    if (step === '..') folder.pop();
    else if (step !== '.' && step !== '') folder.push(step);
  });
  return folder.join('/');
}

export function partsIn(file: Uint8Array<ArrayBuffer>): Parts {
  const { read } = readZip(file);
  const xml = async (name: string): Promise<XmlElement | undefined> => {
    const bytes = await read(name);
    return bytes === undefined ? undefined : parseXml(textOf(bytes));
  };
  const related = async (
    name: string,
    isOutside: boolean,
  ): Promise<Readonly<XmlElement['attrs']>[]> => {
    const cut = name.lastIndexOf('/') + 1;
    const list = await xml(`${name.slice(0, cut)}_rels/${name.slice(cut)}.rels`);
    const found = list === undefined ? [] : elementsOf(list, 'Relationship');
    return found
      .map(({ attrs }) => attrs)
      .filter((attrs) => (attrs['TargetMode'] === 'External') === isOutside);
  };
  return {
    bytes: read,
    xml,
    async pointers(name) {
      const found = await related(name, false);
      return new Map(
        found.map((attrs) => [
          attrs['Id'] ?? '',
          { to: nameFrom(name, attrs['Target'] ?? ''), type: attrs['Type'] ?? '' },
        ]),
      );
    },
    async addresses(name) {
      const found = await related(name, true);
      return new Map(found.map((attrs) => [attrs['Id'] ?? '', attrs['Target'] ?? '']));
    },
  };
}

/** The part of a kind that another one points to: `pages`, `masters`, `theme`… */
export const ofType = (pointers: ReadonlyMap<string, Pointer>, type: string): string[] =>
  [...pointers.values()].filter((one) => one.type.endsWith(`/${type}`)).map(({ to }) => to);

/** The kinds of pictures that a browser shows. */
const PICTURES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};
function addressOf(bytes: Uint8Array, type: string): string {
  let binary = '';
  // oxlint-disable-next-line no-restricted-syntax -- in pieces, as a call takes only so many arguments
  for (let at = 0; at < bytes.length; at += 8192)
    binary += String.fromCodePoint(...bytes.subarray(at, at + 8192));
  return `data:${type};base64,${btoa(binary)}`;
}
/** A picture of the file as an address; nothing for one that a browser does not show. */
export async function pictureIn(parts: Parts, name: string): Promise<string | undefined> {
  const type = PICTURES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()];
  const bytes = type === undefined ? undefined : await parts.bytes(name);
  return type === undefined || bytes === undefined ? undefined : addressOf(bytes, type);
}
