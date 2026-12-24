/** The languages of the toolbar: those that the editor has words for. */

/** English first: the play functions look for its words. */
export const LOCALES = { 'en-US': 'English', 'ja-JP': '日本語', 'zh-CN': '简体中文' };

/** `ja`, `zh`; `en` until a language is chosen. */
export const languageOf = (globals: Record<string, unknown>): string =>
  typeof globals['locale'] === 'string' ? globals['locale'].slice(0, 2) : 'en';

/** A `play` that looks for the English texts: it does not run while another language is chosen. */
export const inEnglish =
  <C extends { globals: Record<string, unknown> }>(play: (context: C) => Promise<void>) =>
  async (context: C): Promise<void> => {
    if (languageOf(context.globals) === 'en') await play(context);
  };
