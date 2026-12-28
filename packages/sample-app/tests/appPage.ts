/** The app on a page of the test, as somebody uses it: by what is written on its buttons. */
import { flush, waitFor } from '../../../tests/dom';
import { all, draw, named, one } from '../../../tests/stage';
import { memoryStore } from './memoryStore';

/** On a store of its own, or on another one. */
export const start = async (
  kept: Pick<ReturnType<typeof memoryStore>, 'store'> = memoryStore(),
) => {
  const [{ App }, { load }] = await Promise.all([import('../src/app'), import('../src/loading')]);
  // The one before may have ended on another page
  location.hash = '';
  localStorage.clear();
  await Bun.sleep(0);
  const { store } = kept;
  draw(App, { store, loaded: await load(store) });
  await flush();
  return { store, again: () => load(store) };
};
/** A button or a link, also one in a menu. */
const buttonWith = (text: string): HTMLElement | undefined =>
  all('button, a, summary').find(({ textContent }) => textContent === text);
export const button = (text: string): HTMLElement => {
  const found = buttonWith(text);
  if (found === undefined) throw new Error(`no button ${text}`);
  return found;
};
export const press = async (...texts: string[]): Promise<void> => {
  const [text, ...others] = texts;
  if (text === undefined) return;
  const isNamed = text.includes(': ') || text === 'Back';
  // The page before may still be drawn
  await waitFor(
    () => (isNamed ? all(`[aria-label="${text}"]`)[0] : buttonWith(text)) !== undefined,
  );
  (isNamed ? named(text) : button(text)).click();
  await flush();
  await press(...others);
};
export const heading = (): string => one('.title h1').textContent;
