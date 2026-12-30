/** What a file is shown as, by its name. */
const PDF = /\.pdf$/iu;
const PICTURES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
};
/** Files that a drawing is read from, or a text with one in it. */
const DRAWING =
  /\.(?:megu|drawio|flow\.json|mdx?|markdown|mmd|mermaid|sql|puml|plantuml|pu|vsd[xm]|vstx|ppt[xm]|ppsx|potx|gliffy|csv|tsv|xls[xm])$/iu;

export const isPdf = (name: string): boolean => PDF.test(name);
/** The type of a picture. The system does not always say it. */
export const pictureType = (name: string): string | undefined =>
  PICTURES[/\.(?<end>[a-z]+)$/iu.exec(name)?.groups?.['end']?.toLowerCase() ?? ''];
export const mayBeDrawing = (name: string): boolean => DRAWING.test(name);
