/** The list of the shapes, from wherever the panel on the left is. */
import type { Steps } from './diagramPanels';

/** On a phone the panel is closed at first, and beside a drawing with something in it, it shows what is there. */
export async function listShapes({
  canvas,
  userEvent,
}: Pick<Steps, 'canvas' | 'userEvent'>): Promise<void> {
  if (canvas.queryByRole('tab', { name: 'Shapes' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('tab', { name: 'Shapes' }));
}
