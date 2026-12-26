/** What the story of making one shape of several does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Chooses all, and cuts the round ones out of the ticket. */
export async function cutTicket(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(8)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await openFormat(canvas, userEvent);
  await userEvent.click(
    await canvas.findByRole('button', { name: 'Cut the front ones out of the back one' }),
  );
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(1));
  await userEvent.click(await canvas.findByRole('button', { name: 'Move the shapes in it' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-piece]')).toHaveLength(8));
}
