/** What the stories of hard to read texts and of the drawing alone do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Finds the pale text in the list, and makes it darker. */
export async function fixFaint(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(3)(steps);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Hard to read' }));
  await expect(part.getAllByRole('listitem')).toHaveLength(2);
  await userEvent.click(part.getByRole('button', { name: /^Later/u }));
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  await userEvent.click(text.getByRole('button', { name: 'Fix the color' }));
  const row = await text.findByText(/· AA$/u);
  row.scrollIntoView({ block: 'center' });
}

/** Ctrl and the backslash leave the drawing alone on the screen. */
export async function hidePanels(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(3)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard(String.raw`{Control>}\{/Control}`);
  await waitFor(() => expect(canvas.queryByRole('button', { name: 'Undo' })).toBeNull());
  await expect(canvas.getByRole('button', { name: 'Show the panels' })).toBeVisible();
}
