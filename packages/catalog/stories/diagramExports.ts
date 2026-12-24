/** What the story of exports does. */
import { expect, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Gives the sign one more picture to be exported as. */
export async function addPicture(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Export' }));
  await expect(part.getAllByRole('combobox')).toHaveLength(3);
  await userEvent.click(part.getByRole('button', { name: 'Add an export' }));
  await expect(await part.findByRole('combobox', { name: 'Picture 4' })).toHaveValue('png 3');
}
