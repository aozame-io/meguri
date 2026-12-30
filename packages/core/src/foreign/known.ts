/** Which files are of Gliffy or Lucidchart. It stands apart from what reads them, which is loaded with the first such file. */
import { listIn, rawIn } from '../loose';

export function isGliffy(file: unknown): boolean {
  const { contentType, stage } = rawIn(file);
  return (
    String(contentType).startsWith('application/gliffy') ||
    listIn(rawIn(stage)['objects']) !== undefined
  );
}

/** The column names are written with and without capitals. */
export const isLucid = (text: string): boolean =>
  /^\uFEFF?"?id"?,"?name"?,"?shape library"?,"?page id"?,/iu.test(text);
