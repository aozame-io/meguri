/** What the parts of a slide in a PowerPoint file share while it is written: its ids, its links and its pictures. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import type { Measure } from '../draw/text';
import { targetOf } from '../file/address';
import type { XmlElement } from '../file/xml';
import type { Line, Shape } from '../model';
import type { SlideTheme } from '../theme';
import { x } from './parts';

const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export type Relation = {
  readonly id: string;
  readonly type: string;
  readonly target: string;
  readonly isOutside: boolean;
};
/** What a file in the package leads to. Asked for the same again, it gives the same name. */
export class Relations {
  readonly #all: Relation[] = [];
  add(kind: string, target: string, isOutside = false): string {
    const type = `${RELATIONS}/${kind}`;
    const known = this.#all.find((one) => one.type === type && one.target === target);
    if (known !== undefined) return known.id;
    const id = `rId${String(this.#all.length + 1)}`;
    this.#all.push({ id, type, target, isOutside });
    return id;
  }
  file(): XmlElement {
    const xmlns = 'http://schemas.openxmlformats.org/package/2006/relationships';
    return x(
      'Relationships',
      { xmlns },
      ...this.#all.map(({ id, type, target, isOutside }) =>
        x('Relationship', {
          Id: id,
          Type: type,
          Target: target,
          TargetMode: isOutside ? 'External' : undefined,
        }),
      ),
    );
  }
}

/** The pictures of the file, each of them once. */
export class Media {
  readonly #names = new Map<string, string>();
  readonly files: { readonly name: string; readonly bytes: Uint8Array }[] = [];
  /** The name of the file with that picture. `key` stands for what it shows. */
  add(key: string, ending: string, bytes: Uint8Array): string {
    const known = this.#names.get(key);
    if (known !== undefined) return known;
    const name = `image${String(this.files.length + 1)}.${ending}`;
    this.#names.set(key, name);
    this.files.push({ name: `ppt/media/${name}`, bytes });
    return name;
  }
}

/** The charts of the file, each with a workbook that has its numbers. */
export class Charts {
  readonly files: { readonly file: XmlElement; readonly book: Uint8Array }[] = [];
  /** The name of the file with that chart. */
  add(file: XmlElement, book: Uint8Array): string {
    this.files.push({ file, book });
    return `chart${String(this.files.length)}.xml`;
  }
}

/** A picture of a shape, for what the format has no words for, and where it stands. */
export type Shot = { readonly bytes: Uint8Array; readonly at: Box };
/** Draws a thing alone, as it is given. Nothing where there is nothing to see. */
type Shoot = (thing: Shape | Line) => Promise<Shot | undefined>;

export type Sheet = {
  readonly scene: Scene;
  readonly measure: Measure;
  readonly theme: SlideTheme | undefined;
  readonly relations: Relations;
  readonly media: Media;
  readonly charts: Charts;
  /** How much larger all of it gets on the slide in the end. */
  readonly scale: number;
  /** The file of the page with that id. */
  readonly slideOf: (page: string) => string | undefined;
  readonly shoot: Shoot;
  /** The number of a thing, which the ends of lines name. */
  readonly idOf: (thing: ThingId) => number;
  /** The shapes that lines can be tied to: at the middles of their sides, and `round` ones between them too. */
  readonly ties: Map<string, 'four' | 'round'>;
  /** A number for something that no line ends at. */
  readonly nextId: () => number;
};

/** What a press on a thing or a text does, when it is something that a presentation can do. */
export function linkOf(sheet: Sheet, link: string | undefined): XmlElement | undefined {
  const target = targetOf(link);
  if (target === undefined || 'actions' in target) return undefined;
  if ('address' in target)
    return x('a:hlinkClick', { 'r:id': sheet.relations.add('hyperlink', target.address, true) });
  const slide = sheet.slideOf(target.page);
  if (slide === undefined) return undefined;
  return x('a:hlinkClick', {
    'r:id': sheet.relations.add('slide', slide),
    action: 'ppaction://hlinksldjump',
  });
}
