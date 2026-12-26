/** What the story of an app with colors of its own does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Fills the first shape with a color of the app. */
export async function takeOffers(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const look = within(await canvas.findByRole('region', { name: 'Look' }));
  await userEvent.click(look.getByRole('button', { name: /^Fill: #/u }));
  await userEvent.click(await look.findByRole('radio', { name: 'Mist' }));
  await waitFor(() => expect(look.getByRole('button', { name: 'Fill: #bfd7ea' })).toBeVisible());
  await userEvent.click(look.getByRole('button', { name: 'Fill: #bfd7ea' }));
}
