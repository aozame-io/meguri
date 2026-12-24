import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Shows the points of the cup with the keyboard, and chooses the first of them. */
export async function shapeCup(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  // The saucer and the handle lie behind the cup
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Enter}');
  await waitFor(() => expect(drawing.querySelectorAll('[data-knot]')).toHaveLength(4));
  await userEvent.keyboard('{Tab}');
  await waitFor(() => expect(drawing.querySelectorAll('[data-pull]').length).toBeGreaterThan(0));
}
