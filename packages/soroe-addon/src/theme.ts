/** The look of the docs page, for the editor on it: Soroe says it in its own names, and Najimu reads others. */
const FROM = '--soroe-';
const TO = '--najimu-';

/** The page has the typeface of Soroe already, so the one of Najimu is not loaded beside it. */
const FONTS = ['font', 'font-mono'];

/** Light or dark as the page is, and in the colors of the catalog's own theme if it has one, also when they change. */
export function followTheme(element: HTMLElement): void {
  const page = document.querySelector<HTMLElement>('#docs-root');
  if (page === null) return;
  const follow = (): void => {
    element.dataset['najimuTheme'] = page.dataset['soroeTheme'] === 'dark' ? 'dark' : 'light';
    element.removeAttribute('style');
    FONTS.forEach((name) => {
      element.style.setProperty(`${TO}${name}`, `var(${FROM}${name})`);
    });
    // The page has a theme of its own as variables in its `style`
    Array.from(page.style, (name) => name)
      .filter((name) => name.startsWith(FROM))
      .forEach((name) => {
        element.style.setProperty(name.replace(FROM, TO), page.style.getPropertyValue(name));
      });
  };
  follow();
  new MutationObserver(follow).observe(page, { attributeFilter: ['data-soroe-theme', 'style'] });
}
