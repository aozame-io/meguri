/**
 * What reads a design is loaded beside the editor, and before a file that needs it is opened, as few drawings have one. So
 * what reads a page or a text at once finds it there.
 */
import { DiagramError } from '../file/error';
import { jsonIn } from '../loose';
import type { Page, Thing } from '../model';
import type { OwnScribe } from '../written/scribe';
import type { Home } from '../written/things';
import type { cardsIn, designThings, scribedDesign, SPEECHES, withLines } from './all';
import { designNameOf, designsOn, hasDesign, mayBeDesignFile } from './known';
import type { FromFile, Problem } from './speech';

/** What the editor does with it by itself. All else is asked of `./all` by who shows it. */
export type Designs = {
  readonly SPEECHES: typeof SPEECHES;
  readonly cardsIn: typeof cardsIn;
  readonly designThings: typeof designThings;
  readonly scribedDesign: typeof scribedDesign;
  readonly withLines: typeof withLines;
};
let designs: Designs | undefined;

/** For who has it from the start. */
export function keepDesigns(all: Designs): void {
  designs = all;
}
/** Without a network all else goes on, and only a design cannot be read. */
export async function loadDesigns(): Promise<void> {
  if (designs !== undefined) return;
  try {
    keepDesigns(await import('./all'));
  } catch {
    // The next text that needs it says so
  }
}
function now(): Designs {
  if (designs === undefined)
    throw new DiagramError('what reads this design is not loaded yet: try it again');
  return designs;
}
/** What a text in our own words tells. */
export function thingsOfDesign(text: string, home: Home): Thing[] {
  const { designThings: read, SPEECHES: all } = now();
  return read(text, home, all[designNameOf(text) ?? 'dynamo']);
}
/** What writes the drawing back into such a text, as soon as it is there. */
export function designScribe(text: string): OwnScribe | undefined {
  const name = designNameOf(text);
  if (designs === undefined || name === undefined) return undefined;
  const { scribedDesign: write, SPEECHES: all } = designs;
  return (was, scope, told, tell) => write(was, scope, told, tell, all[name]);
}
/** The page with the lines from what is read to the keys that find it. */
export function answered(page: Page): Page {
  if (designs === undefined || !hasDesign(page)) return page;
  const { withLines: draw, SPEECHES: all } = designs;
  return designsOn(page).reduce((one, name) => draw(one, all[name]), page);
}
/** What is not right in the designs of a page, in words for an AI. */
export function designProblemsIn(page: Page): readonly (Problem & { readonly said: string })[] {
  if (designs === undefined) return [];
  const { cardsIn: read, SPEECHES: all } = designs;
  return designsOn(page).flatMap((name) => {
    const speech = all[name];
    return speech
      .problems(read(page, speech))
      .map(({ kind, id, names }) => ({ kind, id, names, said: speech.said[kind] ?? kind }));
  });
}
function fromFile(text: string): FromFile | undefined {
  const { dynamo, mongo } = now().SPEECHES;
  const file = jsonIn(text);
  return dynamo.fromFile(file) ?? mongo.fromFile(file);
}
/** The text of a design when it is JSON of AWS or MongoDB, and any other text as it is. */
export const asDesign = (text: string): string =>
  mayBeDesignFile(text) ? (fromFile(text)?.text ?? text) : text;
/** What of such JSON did not come into the text. Nothing for any other text. */
export const leftOutOfDesign = (text: string): readonly (readonly [string, number])[] =>
  designs !== undefined && mayBeDesignFile(text) ? [...(fromFile(text)?.left ?? [])] : [];
