/** Tells the files of other programs from ours. What reads them is loaded with the first such file. */
const isRaw = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isGliffy = (file: unknown): boolean =>
  isRaw(file) &&
  ((typeof file['contentType'] === 'string' &&
    file['contentType'].startsWith('application/gliffy')) ||
    (isRaw(file['stage']) && Array.isArray(file['stage']['objects'])));

/** The column names are written with and without capitals. */
export const isLucid = (text: string): boolean =>
  /^\uFEFF?"?id"?,"?name"?,"?shape library"?,"?page id"?,/iu.test(text);
