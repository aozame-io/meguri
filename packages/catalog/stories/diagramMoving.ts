/** What the story of things that move from one screen to the next does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Opens the red tea on a phone and goes back; then begins with its page. */
export async function openRedTea(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(14)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const stands = async (name: string): Promise<HTMLElement> => {
    await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent(name));
    await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
    return inside.findByRole('group', { name });
  };
  await userEvent.selectOptions(await inside.findByRole('combobox', { name: 'Seen on' }), 'phone');
  const list = await stands('Teas');
  const card = within(list).getByRole('button', { name: 'Red tea' });
  await waitFor(() => expect(card.getBoundingClientRect().width).toBeGreaterThan(20));
  await userEvent.click(card);
  await waitFor(() => expect(window.querySelectorAll('.meguri-play-morph')).toHaveLength(1));
  const page = await stands('Red tea');
  await expect(window.querySelector('.meguri-play-morph')).toBeNull();
  await userEvent.click(within(page).getByRole('button', { name: 'All teas' }));
  await stands('Teas');
  await userEvent.selectOptions(inside.getByRole('combobox', { name: 'Begin with' }), 'Red tea');
  await stands('Red tea');
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}
