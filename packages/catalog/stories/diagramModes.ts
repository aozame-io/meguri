/** What the story of a frame in another mode does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Shows the second card in the evening, which has other colors and words, and no badge. */
export async function turnToEvening(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(8)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const mode = await canvas.findByRole('combobox', { name: 'Mode in here' });
  await userEvent.selectOptions(mode, 'evening');
  await drawnThings(7)(steps);
  await waitFor(() => expect(drawing).toHaveTextContent('Guten Abend'));
  await expect(drawing).toHaveTextContent('Good morning');
}
