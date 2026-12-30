/** What the story of the soft colors does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** A drawing that is black and white stays so until the switch is pressed. */
export async function inSoftColors(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(13)(steps);
  await openFormat(canvas, userEvent);
  const soft = await canvas.findByRole('checkbox', { name: 'Soft colors for shapes and lines' });
  await expect(soft).not.toBeChecked();
  await userEvent.click(soft);
  await waitFor(() => expect(soft).toBeChecked());
}
