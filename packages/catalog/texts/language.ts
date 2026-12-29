/** The languages of the toolbar: those that the editor has words for. */

/** English first: the play functions look for its words. */
export const LOCALES = { 'en-US': 'English', 'ja-JP': '日本語', 'zh-CN': '简体中文' };

/** `ja`, `zh`; `en` until a language is chosen. */
export const languageOf = (globals: Record<string, unknown>): string =>
  typeof globals['locale'] === 'string' ? globals['locale'].slice(0, 2) : 'en';

/**
 * A diagram is drawn some frames after it is on the page. On a busy machine they took longer than the second that `waitFor`
 * gives: this waits for the frames themselves, however long they take.
 */
async function drawn(frames = 5): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  if (frames > 1) await drawn(frames - 1);
}
/** A `play` that looks for the English texts: it does not run while another language is chosen. */
export const inEnglish =
  <C extends { globals: Record<string, unknown> }>(play: (context: C) => Promise<void>) =>
  async (context: C): Promise<void> => {
    if (languageOf(context.globals) !== 'en') return;
    await drawn();
    await play(context);
  };
