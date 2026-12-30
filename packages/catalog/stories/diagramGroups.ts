/** What the story of the groups of pages does, for its play function. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Folds a group, in which the page that is shown stays, and takes that page out by its menu. */
export async function foldGroup({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  // On a phone the pages are below the drawing
  const list = canvas.queryByRole('tab', { name: 'Layers' });
  if (list !== null) await userEvent.click(list);
  const pages = within(await canvas.findByRole('navigation', { name: 'Pages' }));
  await userEvent.click(pages.getByRole('button', { name: 'Payment' }));
  await userEvent.click(pages.getByRole('button', { name: 'Orders' }));
  await waitFor(() => expect(pages.queryByRole('button', { name: 'Refund' })).toBeNull());
  await expect(pages.getByRole('button', { name: 'Payment' })).toHaveAttribute(
    'aria-current',
    'page',
  );
}
