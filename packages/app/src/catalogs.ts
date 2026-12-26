/** The addresses of the catalogs that the reader has opened, for the next start. Where nothing can be kept, none are. */
const KEY = 'meguri.catalogs';

export function keptCatalogs(): readonly string[] {
  try {
    const read: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(read) ? read.filter((one) => typeof one === 'string') : [];
  } catch {
    return [];
  }
}
export function keepCatalogs(urls: readonly string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(urls));
  } catch {
    // They are open as long as the app is
  }
}
