/** Which files are of Gliffy or Lucidchart. It stands apart from what reads them, which is loaded with the first such file. */
import { isRecord } from '../catalog/values';

export const isGliffy = (file: unknown): boolean =>
  isRecord(file) &&
  (String(file['contentType']).startsWith('application/gliffy') ||
    (isRecord(file['stage']) && Array.isArray(file['stage']['objects'])));

/** The column names are written with and without capitals. */
export const isLucid = (text: string): boolean =>
  /^\uFEFF?"?id"?,"?name"?,"?shape library"?,"?page id"?,/iu.test(text);
