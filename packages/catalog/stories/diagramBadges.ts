/** What the story of a picture that becomes shapes does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Turns the picture into shapes, and makes them larger with their lines. */
export async function growBadge(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(2)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Turn into shapes' }));
  await drawnThings(5)(steps);
  await userEvent.click(await canvas.findByLabelText('Order and groups', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Scale with lines and text' }));
  const part = within(await canvas.findByRole('region', { name: 'Scale with lines and text' }));
  const size = part.getByRole('spinbutton', { name: /^Size/u });
  await userEvent.clear(size);
  await userEvent.type(size, '150');
  await waitFor(() => expect(size).toHaveValue(150));
  await userEvent.click(part.getByRole('button', { name: 'Scale' }));
  const width = canvas.getByRole('spinbutton', { name: /^Width/u });
  await waitFor(() => expect(width).toHaveValue(171));
}
