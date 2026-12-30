/** What the story of the ways from screen to screen does. */
import { expect, fireEvent, waitFor, within } from '@soroe/soroe/test';

import { itemOf } from './asking';
import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Opens an order, asks to cancel it, and keeps it: the question lies on the order until then. */
export async function askOnTop(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(11)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const screens = (): number => window.querySelectorAll('.meguri-play').length;
  const list = await inside.findByRole('group', { name: 'Orders' });
  // A press beside the places shows for a moment where they are
  await userEvent.click(list);
  await expect(list).toHaveAttribute('data-shows');
  await userEvent.click(within(list).getByRole('button', { name: 'Green tea, 2 boxes' }));
  // The last one is gone when the motion ends
  await waitFor(() => expect(screens()).toBe(1));
  const order = await inside.findByRole('group', { name: 'Green tea' });
  await userEvent.click(within(order).getByRole('button'));
  const question = await inside.findByRole('group', { name: 'Cancel it for good?' });
  await expect(screens()).toBe(2);
  await userEvent.click(within(question).getByRole('button', { name: 'Keep the order' }));
  await waitFor(() => expect(screens()).toBe(1));
  await expect(inside.getByRole('status')).toHaveTextContent('Green tea');
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}

/** Lets all the screens come with a spring that bounces less than at first. */
export async function chooseSpring(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(11)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  await fireEvent.contextMenu(drawing, { clientX: 5, clientY: 5 });
  await userEvent.click(await itemOf(steps, 'Select all lines'));
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'While you try the screens' }));
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Speed' }), 'Your own curve');
  await expect(await part.findByRole('spinbutton', { name: 'Point 1, time' })).toHaveValue(0);
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Speed' }), 'Bouncy spring');
  const bounce = await part.findByRole('spinbutton', { name: /^Bounce/u });
  await userEvent.clear(bounce);
  await userEvent.type(bounce, '60');
  const curve = await part.findByRole('img', { name: 'Curve of the speed' });
  curve.scrollIntoView({ block: 'center' });
}
