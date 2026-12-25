/** The parts of a Visio file, and how they point to each other. */
import { elementsOf, parseXml, type XmlElement } from '../file/xml';
import { readZip } from './zip';

/** Where something points to: another part of the file, by its name in the archive. */
type Pointer = { readonly to: string; readonly type: string };
export type Parts = {
  readonly bytes: (name: string) => Promise<Uint8Array<ArrayBuffer> | undefined>;
  readonly xml: (name: string) => Promise<XmlElement | undefined>;
  /** What a part points to, by the ids that it uses for them. */
  readonly pointers: (name: string) => Promise<ReadonlyMap<string, Pointer>>;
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
  return {
    bytes: read,
    xml,
    async pointers(name) {
      const cut = name.lastIndexOf('/') + 1;
      const list = await xml(`${name.slice(0, cut)}_rels/${name.slice(cut)}.rels`);
      const found = list === undefined ? [] : elementsOf(list, 'Relationship');
      return new Map(
        found
          .filter(({ attrs }) => attrs['TargetMode'] !== 'External')
          .map(({ attrs }) => [
            attrs['Id'] ?? '',
            { to: nameFrom(name, attrs['Target'] ?? ''), type: attrs['Type'] ?? '' },
          ]),
      );
    },
  };
}

/** The part of a kind that another one points to: `pages`, `masters`, `theme`… */
export const ofType = (pointers: ReadonlyMap<string, Pointer>, type: string): string[] =>
  [...pointers.values()].filter((one) => one.type.endsWith(`/${type}`)).map(({ to }) => to);
