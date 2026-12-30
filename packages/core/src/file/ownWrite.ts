import { trimmed } from '../cells/cells';
/**
 * Writes our own form: JSON with a line for each thing, so that Git shows what changed, and only what is not as usual.
 */
import { withoutShown } from '../draw/showing';
import { nameFor } from '../id';
import type { Kit } from '../kit';
import type { Diagram, Page, Thing } from '../model';
import { cellsText } from './cells';
import { commentAs } from './comments';
import { fontAs } from './fonts';
import { kitAs } from './kits';
import { TYPE, VERSION } from './ownForm';
import { thingAs, type Pictures } from './ownThings';
import { ruleAs } from './rules';
import { offLayer } from './sound';
import { stylesAs } from './styles';
import { elementsOf, writeXml, type XmlElement } from './xml';

/** Each picture once, however often it is used. */
function pictureStore(): Pictures {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  return {
    nameOf(picture) {
      const before = names.get(picture);
      if (before !== undefined) return before;
      let name = nameFor(picture);
      // oxlint-disable-next-line no-restricted-syntax -- goes on until a name is free
      while (taken.has(name)) name += '-';
      taken.add(name);
      names.set(picture, name);
      return name;
    },
    all: () => [...names].map(([picture, name]) => [name, picture]),
  };
}

const without = (element: XmlElement, name: string): XmlElement => ({
  ...element,
  children: elementsOf(element).filter((one) => one.name !== name),
});

/** The parts of an object with a line for each, some of them with lines inside. */
const lines = (parts: readonly (string | undefined)[], indent: string): string =>
  `{\n${parts
    .filter((part) => part !== undefined)
    .map((part) => `${indent}  ${part}`)
    .join(',\n')}\n${indent}}`;
const part = (name: string, value: unknown): string | undefined =>
  value === undefined ? undefined : `${JSON.stringify(name)}: ${JSON.stringify(value)}`;

const backdropAs = ({ backdrop }: Page, pictures: Pictures): unknown =>
  backdrop !== undefined && 'image' in backdrop
    ? { ...backdrop, image: pictures.nameOf(backdrop.image) }
    : backdrop;
function pageAs(page: Page, pictures: Pictures): string {
  const { kept } = page;
  const drawio = kept && writeXml({ ...kept.page, children: [without(kept.model, 'root')] });
  const comments = (page.comments ?? []).map((one) => `        ${JSON.stringify(commentAs(one))}`);
  const things = page.things.map((thing) => `        ${JSON.stringify(thingAs(thing, pictures))}`);
  return lines(
    [
      part('id', page.id),
      part('name', page.name),
      part('folder', page.folder),
      part('grid', page.grid ? undefined : false),
      part('gridSize', page.gridSize === 10 ? undefined : page.gridSize),
      part('background', page.background),
      part('slide', page.slide),
      part('notes', page.notes),
      part('guides', page.guides),
      part('opening', page.opening),
      part('measures', page.measures),
      part('paper', page.paper),
      part('backdrop', backdropAs(page, pictures)),
      part('math', page.math === true ? true : undefined),
      part('rules', page.rules?.map(ruleAs)),
      part('drawio', drawio),
      page.cells &&
        `"cells": ${cellsText({ ...page.cells, rows: trimmed(page.cells.rows) }, '      ')}`,
      `"things": [\n${things.join(',\n')}\n      ]`,
      comments.length === 0 ? undefined : `"comments": [\n${comments.join(',\n')}\n      ]`,
    ],
    '    ',
  );
}

function kitLines(kit: Kit, pictures: Pictures): string {
  const { id, name, styles, things } = kitAs(kit, (thing) => thingAs(thing, pictures));
  const rows = things.map((thing) => `        ${JSON.stringify(thing)}`);
  return lines(
    [
      part('id', id),
      part('name', name),
      part('styles', styles),
      rows.length === 0 ? undefined : `"things": [\n${rows.join(',\n')}\n      ]`,
    ],
    '    ',
  );
}

const PLAIN: Pictures = { nameOf: (picture) => picture, all: () => [] };
/** A thing, and a page, as they are read back by `readThing` and `readPage`. */
export function thingValue(thing: Thing): unknown {
  const text = JSON.stringify(thingAs(thing, PLAIN));
  return JSON.parse(text);
}
export const pageValue = (page: Page): unknown => JSON.parse(pageAs(page, PLAIN));

/** The drawing as the text of a file of our own form. */
export function writeOwn(whole: Diagram): string {
  const diagram = withoutShown(whole);
  const pictures = pictureStore();
  const pages = diagram.pages.map((page) => pageAs(offLayer(page), pictures));
  const kits = (diagram.kits ?? []).map((kit) => kitLines(kit, pictures));
  const fonts = (diagram.fonts ?? []).map((font) => `    ${JSON.stringify(fontAs(font))}`);
  const all = pictures.all().map(([name, picture]) => part(name, picture));
  return `${lines(
    [
      part('type', TYPE),
      part('version', VERSION),
      part(
        'drawio',
        diagram.kept === undefined ? undefined : writeXml(without(diagram.kept, 'diagram')),
      ),
      part('styles', stylesAs(diagram.styles)),
      kits.length === 0 ? undefined : `"kits": [${kits.join(', ')}]`,
      `"pages": [${pages.join(', ')}]`,
      fonts.length === 0 ? undefined : `"fonts": [\n${fonts.join(',\n')}\n  ]`,
      all.length === 0 ? undefined : `"pictures": ${lines(all, '  ')}`,
    ],
    '',
  )}\n`;
}
