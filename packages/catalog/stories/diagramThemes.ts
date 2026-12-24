/** What the story of colors for each theme does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Lets the color of the brand be worked out for dark paper, and gives it one of its own again. */
export async function changeTheme(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const fill = (): string =>
    drawing.querySelector('[data-thing="bar"] path')?.getAttribute('fill') ?? '';
  await expect(fill()).toBe('light-dark(#1e7a3c, #f2b84b)');
  await openFormat(canvas, userEvent);
  const brand = within(await canvas.findByRole('group', { name: 'Brand' }));
  const own = brand.getByRole('checkbox', { name: 'In the dark theme' });
  await userEvent.click(own);
  await waitFor(() => expect(fill()).not.toContain('#f2b84b'));
  await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(fill()).toContain('#f2b84b'));
}
