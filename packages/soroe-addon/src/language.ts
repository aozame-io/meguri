/** The language of the catalog around the page. The page itself says `en`, unless a story sets another one. */
export function languageNow(): string {
  const own = document.documentElement.lang;
  try {
    if (globalThis.parent === globalThis.window) return own;
    const { lang } = globalThis.parent.document.documentElement;
    return lang === '' ? own : lang;
  } catch {
    // The catalog stands in a page of another origin
    return own;
  }
}
