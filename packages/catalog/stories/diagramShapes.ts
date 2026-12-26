/** What the stories of the shapes do in the list of them. */
import { expect, waitFor } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Looks for all that an ER diagram is made of. */
export async function findEntities({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // The lists of a narrow editor close once it knows its width, before it draws
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(21));
  // On a phone the list is closed at first
  if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(
    await canvas.findByRole('searchbox', { name: 'Find a shape' }),
    'ER diagram',
  );
  await waitFor(() =>
    expect(canvas.getByRole('button', { name: 'Identifying relationship' })).toBeVisible(),
  );
}
