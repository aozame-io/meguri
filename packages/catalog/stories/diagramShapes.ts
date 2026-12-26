/** What the stories of the shapes do in the list of them. */
import { expect, waitFor } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Opens the kind with the figures and signs, in place of the general one. */
export async function openSigns({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  // On a phone the list is closed at first
  if (canvas.queryByRole('tab', { name: 'Shapes' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  const kind = await canvas.findByText('Figures and signs', { selector: 'summary *, summary' });
  await userEvent.click(await canvas.findByText('General', { selector: 'summary *, summary' }));
  await userEvent.click(kind);
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Heart' })).toBeVisible());
}
