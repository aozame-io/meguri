/** A package of files that lead to each other, as the programs for slides and tables write them. */
import { writeXml, type XmlElement } from '../file/xml';
import { zipOf } from '../file/zip';
import { x } from './parts';
import type { Relations } from './sheet';

/** Signs that XML cannot hold, as some texts bring them from a clipboard. */
const UNWRITABLE = /[^\P{Cc}\t\n\r]/gu;
/** The files of the package by their names, with what each leads to beside it. */
export class Package {
  readonly files: { readonly name: string; readonly bytes: Uint8Array }[] = [];
  readonly #types: [path: string, type: string][] = [];
  add(path: string, type: string, file: XmlElement, relations?: Relations): void {
    this.#write(path, file);
    this.#types.push([`/${path}`, type]);
    if (relations !== undefined) this.relate(path, relations);
  }
  relate(path: string, relations: Relations): void {
    const slash = path.lastIndexOf('/') + 1;
    this.#write(`${path.slice(0, slash)}_rels/${path.slice(slash)}.rels`, relations.file());
  }
  #write(name: string, file: XmlElement): void {
    const text = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${writeXml(file).replaceAll(UNWRITABLE, '')}`;
    this.files.push({ name, bytes: new TextEncoder().encode(text) });
  }
  /** The list of what is in it, which a reader looks for first. */
  packed(): Uint8Array<ArrayBuffer> {
    const endings = {
      rels: 'application/vnd.openxmlformats-package.relationships+xml',
      xml: 'application/xml',
      png: 'image/png',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };
    const list = x(
      'Types',
      { xmlns: 'http://schemas.openxmlformats.org/package/2006/content-types' },
      ...Object.entries(endings).map(([ending, type]) =>
        x('Default', { Extension: ending, ContentType: type }),
      ),
      ...this.#types.map(([path, type]) => x('Override', { PartName: path, ContentType: type })),
    );
    const own = new Package();
    own.#write('[Content_Types].xml', list);
    return zipOf([...own.files, ...this.files]);
  }
}
