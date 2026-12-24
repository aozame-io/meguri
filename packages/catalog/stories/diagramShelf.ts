/** What the story of a frame that cuts off does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Lets all of the cards be seen, and cuts them off again. */
export async function cutShelf(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const cut = (): number => drawing.querySelectorAll('g[clip-path] > [data-thing]').length;
  await expect(cut()).toBe(5);
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Container' }));
  const clips = part.getByRole('checkbox', { name: 'Cut off what reaches beyond it' });
  await expect(clips).toBeChecked();
  await userEvent.click(clips);
  await waitFor(() => expect(cut()).toBe(0));
  await userEvent.click(clips);
  await waitFor(() => expect(cut()).toBe(5));
}
