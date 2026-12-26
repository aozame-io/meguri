import { expect, waitFor, within } from '@soroe/soroe/test';

/** Looks for a comment, puts it in other words, and moves its sign. */
import type { Steps } from './diagramPanels';

export async function findComment({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-screen]')).toHaveLength(4));
  await userEvent.click(await canvas.findByRole('button', { name: 'Comments (2 open)' }));
  const panel = within(await canvas.findByRole('complementary', { name: 'Comments' }));
  await userEvent.type(await panel.findByRole('searchbox'), 'types');
  await waitFor(() => expect(panel.getAllByRole('listitem')).toHaveLength(1));
  await userEvent.click(panel.getByRole('button', { name: /Could this be checked/u }));
  await userEvent.click(await panel.findByRole('button', { name: 'Edit' }));
  const field = await panel.findByRole('textbox', { name: 'Comment' });
  await userEvent.clear(field);
  await userEvent.type(field, 'Check this while the reader types.');
  await userEvent.click(panel.getByRole('button', { name: 'Save' }));
  await expect(await panel.findByText('edited')).toBeVisible();
  const sign = await canvas.findByRole('button', { name: /^Comment 2,/u });
  const before = sign.style.translate;
  sign.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  await waitFor(() => expect(sign.style.translate).not.toBe(before));
  // Pulled up and to the left it goes with what lies there
  const moved = sign.style.translate;
  const { x, y } = sign.getBoundingClientRect();
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: sign, coords: { x, y } },
    { target: sign, coords: { x: x - 30, y: y - 20 } },
    { keys: '[/MouseLeft]', target: sign, coords: { x: x - 30, y: y - 20 } },
  ]);
  await waitFor(() => expect(sign.style.translate).not.toBe(moved));
  await waitFor(() => expect(sign).not.toHaveAttribute('data-held'));
}
