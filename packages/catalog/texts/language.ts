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
/**
 * A hand waits to see what it did. On a busy machine the next press came before the drawing and its panels showed the
 * last one, and what the story ended with went by how fast the machine was. Between two of the Tab key too.
 */
const unhurried = <U extends object>(user: U): U =>
  new Proxy(user, {
    get(target, name): unknown {
      const act: unknown = Reflect.get(target, name);
      if (typeof act !== 'function') return act;
      const once = async (...given: unknown[]): Promise<unknown> => {
        const done: unknown = await Reflect.apply(act, target, given);
        await drawn(2);
        return done;
      };
      if (name !== 'keyboard') return once;
      return async (keys: string): Promise<void> => {
        // oxlint-disable-next-line no-restricted-syntax -- 1 つずつ押し、描かれるのを待つ
        for (const part of keys.split(/(?=\{Tab\})/u)) {
          // oxlint-disable-next-line no-await-in-loop -- 同上
          await once(part);
        }
      };
    },
  });
/** A `play` that looks for the English texts: it does not run while another language is chosen. */
export const inEnglish =
  <C extends { globals: Record<string, unknown>; userEvent: object }>(
    play: (context: C) => Promise<void>,
  ) =>
  async (context: C): Promise<void> => {
    if (languageOf(context.globals) !== 'en') return;
    await drawn();
    await play({ ...context, userEvent: unhurried(context.userEvent) });
  };
