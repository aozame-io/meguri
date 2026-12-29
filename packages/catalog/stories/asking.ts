/** The menu of the right button, on a thing of the drawing. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Presses the first thing that is drawn, so far across and down it, and an item of the menu that comes. */
export async function askFirst(
  { canvas, userEvent }: Steps,
  item: string,
  [across, down]: readonly [number, number] = [0.5, 0.5],
): Promise<HTMLElement> {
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
  const menu = within(await canvas.findByRole('menu', { name: 'What to do here' }));
  // Some have a shortcut after their name
  const name = (said: string): boolean => said.startsWith(item);
  await userEvent.click(await menu.findByRole('menuitem', { name }));
  return drawing;
}
