/** What the stories of following lines and of looking for shapes do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Goes along the lines from the first service to the next, and shows more of them. */
export async function exploreServices({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(11));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.click(await canvas.findByRole('button', { name: 'Follow the lines' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Follow the lines' }));
  const near = await window.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(near.querySelectorAll('[data-thing]')).toHaveLength(7));
  near.focus();
  await userEvent.keyboard('{Tab}{Enter}');
  await waitFor(() => expect(window.getByText('1 in, 1 out')).toBeVisible());
  await userEvent.click(window.getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(near.querySelectorAll('[data-thing]')).toHaveLength(9));
}

/** Looks for a server in the list of shapes. */
export async function findServer({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // The lists of a narrow editor close once it knows its width, before it draws
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(19));
  // On a phone the list is closed at first
  if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find a shape' }), 'server');
  await expect(await canvas.findByRole('button', { name: 'Mail server' })).toBeVisible();
}
