/** What the story of the bar with parts of the app does, for its play function. */
import { expect } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Opens the menu that has the item of the app. */
export async function openFileMenu({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  await expect(canvas.getByRole('button', { name: 'Share' })).toBeVisible();
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await expect(await canvas.findByRole('menuitem', { name: 'New' })).toBeVisible();
}
