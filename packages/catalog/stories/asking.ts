/** The menu of the right button, on a thing of the drawing. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** An item of the menu of the right button, which is open. Those that few look for are behind the last one. */
export async function itemOf({ canvas, userEvent }: Steps, name: string): Promise<HTMLElement> {
  // “Order and groups” in the bar has some of the same
  const menu = within(await canvas.findByRole('menu', { name: 'What to do here' }));
  await menu.findAllByRole('menuitem');
  // Some have a shortcut after their name
  const isIt = (said: string): boolean => said.startsWith(name);
  const more = menu.queryByRole('menuitem', { name: 'More' });
  if (more !== null && menu.queryByRole('menuitem', { name: isIt }) === null)
    await userEvent.click(more);
  return menu.findByRole('menuitem', { name: isIt });
}

/** Presses the first thing that is drawn, so far across and down it, and an item of the menu that comes. */
export async function askFirst(
  steps: Steps,
  item: string,
  [across, down]: readonly [number, number] = [0.5, 0.5],
): Promise<HTMLElement> {
  const { canvas, userEvent } = steps;
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('[data-thing]')).not.toBeNull());
  // The focus brings all of the drawing in sight, and a scroll would close the menu: it is over with the next frame
  drawing.focus();
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  const thing = drawing.querySelector('[data-thing]');
  if (thing === null) throw new Error('nothing is drawn');
  const { left, top, width, height } = thing.getBoundingClientRect();
  const coords = { clientX: left + width * across, clientY: top + height * down };
  await userEvent.pointer({ keys: '[MouseRight]', target: thing, coords });
  await userEvent.click(await itemOf(steps, item));
  return drawing;
}

/** An item of the File menu, which is open, that makes or changes a drawing by its text. */
export async function byText(
  { canvas, userEvent }: Pick<Steps, 'canvas' | 'userEvent'>,
  name: string,
): Promise<void> {
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Text and XML' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name }));
}
