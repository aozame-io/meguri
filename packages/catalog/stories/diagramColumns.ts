/** What the story of a frame with columns does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Changes how many columns the frame has, and back. */
export async function changeColumns(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const columns = (): number => drawing.querySelectorAll('[data-part="columns"] > rect').length;
  await expect(columns()).toBe(12);
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Column guides' }));
  const count = part.getByRole('spinbutton', { name: 'Columns' });
  await waitFor(() => expect(count).toHaveValue(12));
  await userEvent.clear(count);
  await userEvent.type(count, '6');
  await waitFor(() => expect(columns()).toBe(6));
  await userEvent.clear(count);
  await userEvent.type(count, '12');
  await waitFor(() => expect(columns()).toBe(12));
}
