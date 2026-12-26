/** What the story of rulers and guide lines does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Adds a guide line in the panel, and puts it where the photo ends. */
export async function addGuideLine(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const lines = (): number => drawing.querySelectorAll('[data-part="rule"]').length;
  await expect(lines()).toBe(3);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Rulers and guide lines' }));
  await userEvent.click(part.getByRole('button', { name: 'Add a horizontal guide line' }));
  const place = await part.findByRole('spinbutton', { name: 'Horizontal 2' });
  await userEvent.clear(place);
  await userEvent.type(place, '180');
  await waitFor(() => expect(lines()).toBe(4));
  await expect(place).toHaveValue(180);
  place.scrollIntoView({ block: 'center' });
}
