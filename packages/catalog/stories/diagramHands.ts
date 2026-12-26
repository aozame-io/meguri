/** What the story of what begins a move does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** The middle of it, where a hand would be. */
const middleOf = (target: HTMLElement) => {
  const { x, y, width, height } = target.getBoundingClientRect();
  return { target, coords: { clientX: x + width / 2, clientY: y + height / 2 } };
};

/** A menu under the pointer, a price as long as it is held, and an order that is pulled; the thanks go by themselves. */
export async function pullToOrder(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(10)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const shown = async (name: string): Promise<void> => {
    await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent(name));
  };
  const tea = await inside.findByRole('group', { name: 'Green tea' });
  const button = (name: string): HTMLElement => within(tea).getByRole('button', { name });
  // The screen has its size when the window has: before that there is no place to go to
  await waitFor(() => expect(button('Kinds').getBoundingClientRect().width).toBeGreaterThan(20));
  await Promise.all(window.getAnimations().map((animation) => animation.finished));
  await userEvent.pointer(middleOf(button('Kinds')));
  await shown('Leaves, bags or powder');
  await userEvent.pointer(middleOf(inside.getByRole('button', { name: 'Close' })));
  await shown('Green tea');
  await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
  await userEvent.pointer({
    keys: '[MouseLeft>]',
    ...middleOf(button('Hold to see the price')),
  });
  await shown('12 euros for 100 g');
  await userEvent.pointer({ keys: '[/MouseLeft]' });
  await shown('Green tea');
  await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
  // The keys have a way too: to them it is a button as any other
  button('Pull to order').focus();
  await userEvent.keyboard('{Enter}');
  await shown('Thank you!');
  await shown('Green tea');
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}
