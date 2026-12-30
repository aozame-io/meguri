/** Lists of texts that the app keeps from one start to the next. Where nothing can be kept, none are. */
import { fitting, fittingOf, KeptText } from './checked';

export function kept(key: string): readonly string[] | undefined {
  try {
    const text = localStorage.getItem(key);
    return text === null ? undefined : fittingOf(KeptText, JSON.parse(text));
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
    return fitting(KeptText, sessionStorage.getItem(OPEN));
  } catch {
    return undefined;
  }
}

/** The addresses of the catalogs that the reader has opened. */
export const CATALOGS = 'meguri.catalogs';
/** The kinds that are open in the list of shapes. */
export const OPEN_SHAPES = 'meguri.openShapes';
/** Whether new drawings begin in black and white, once somebody has turned the soft colors off. */
export const PLAIN = 'meguri.plain';
