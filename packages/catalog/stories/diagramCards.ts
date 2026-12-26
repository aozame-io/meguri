/** What the story of several things at once does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, unfold, type Steps } from './diagramPanels';

/** Chooses all cards, puts the same gap between them, and names them. */
export async function changeCards(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await openFormat(canvas, userEvent);
  const gap = await canvas.findByRole('spinbutton', { name: 'Gap across' });
  await expect(gap).toHaveValue(null);
  await userEvent.type(gap, '16');
  await waitFor(() => expect(gap).toHaveValue(16));
  await unfold(canvas, userEvent, 'Text and names of all');
  const part = within(canvas.getByRole('region', { name: 'Text and names of all' }));
  await userEvent.type(part.getByRole('textbox', { name: 'Names' }), 'Day #');
  const give = part.getByRole('button', { name: 'Give names' });
  await waitFor(() => expect(give).toBeEnabled());
  await userEvent.click(give);
  give.scrollIntoView({ block: 'center' });
}
