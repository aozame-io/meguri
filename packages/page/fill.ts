/** Puts a drawing into the page. It needs nothing else, so that the command line tool runs it wherever it is. */

export type Told = {
  /** The text of the file. */
  readonly text: string;
  /** The name of the file. */
  readonly name: string;
  /** The text of the file as it was before, to mark what is not the same. */
  readonly earlier?: string | undefined;
};

/** The place for the drawing in the page that `buildPage` makes. */
const PLACE = '<script type="application/json" id="drawing"></script>';

const escaped = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** `page` is what `buildPage` gave. */
export function pageWith(page: string, { text, name, earlier }: Told): string {
  if (!page.includes(PLACE)) throw new Error('this page has no place for a drawing');
  // No text of the drawing can end the script that it is in
  const inside = JSON.stringify({ text, name, earlier }).replaceAll('<', String.raw`\u003c`);
  return page
    .replace(PLACE, () => PLACE.replace('></', () => `>${inside}</`))
    .replace(/<title>[^<]*<\/title>/u, () => `<title>${escaped(name)}</title>`);
}
