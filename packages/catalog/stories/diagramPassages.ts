/** What the story of the ways from screen to screen does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Opens an order, asks to cancel it, and keeps it: the question lies on the order until then. */
export async function askOnTop(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(11)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const screens = (): number => window.querySelectorAll('.meguri-play').length;
  await userEvent.click(await inside.findByRole('button', { name: 'Green tea' }));
  // The last one is gone when the motion ends
  await waitFor(() => expect(screens()).toBe(1));
  const order = await inside.findByRole('group', { name: 'Green tea' });
  await userEvent.click(within(order).getByRole('button'));
  const question = await inside.findByRole('group', { name: 'Cancel it for good?' });
  await expect(screens()).toBe(2);
  await userEvent.click(within(question).getByRole('button', { name: 'Green tea' }));
  await waitFor(() => expect(screens()).toBe(1));
  await expect(inside.getByRole('status')).toHaveTextContent('Green tea');
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}
