/** What the story of a page that scrolls does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Goes down the page to its last line, and opens that. */
export async function scrollShop(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(15)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  await inside.findByRole('group', { name: 'Tea shop' });
  const [page, row] = window.querySelectorAll('.meguri-play-scroll');
  if (page === undefined || row === undefined) throw new Error('nothing scrolls');
  const movedBy = (): string[] =>
    [...window.querySelectorAll('.meguri-play > svg [clip-path] > [transform^="translate(0 -"]')]
      .map((moved) => moved.getAttribute('transform') ?? '')
      .slice(0, 1);
  await expect(movedBy()).toEqual([]);
  page.scrollTop = 120;
  await waitFor(() => expect(movedBy()).toEqual(['translate(0 -120)']));
  row.scrollLeft = 100;
  await userEvent.click(inside.getByRole('button', { name: 'Gift box' }));
  await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent('Gift box'));
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}
