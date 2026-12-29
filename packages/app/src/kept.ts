/** Lists of texts that the app keeps from one start to the next. Where nothing can be kept, none are. */
export function kept(key: string): readonly string[] | undefined {
  try {
    const read: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(read) ? read.filter((one) => typeof one === 'string') : undefined;
  } catch {
    return undefined;
  }
}
export function keep(key: string, texts: readonly string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(texts));
  } catch {
    // They last as long as the app is open
  }
}

const OPEN = 'meguri.open';
/** The drawing that is open in this window, to go on with it when the page is loaded anew. */
export function keepOpen(id: string | undefined): void {
  try {
    if (id === undefined) sessionStorage.removeItem(OPEN);
    else sessionStorage.setItem(OPEN, id);
  } catch {
    // Then the list is shown
  }
}
export function wasOpen(): string | undefined {
  try {
    return sessionStorage.getItem(OPEN) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The addresses of the catalogs that the reader has opened. */
export const CATALOGS = 'meguri.catalogs';
/** The kinds that are open in the list of shapes. */
export const OPEN_SHAPES = 'meguri.openShapes';
