import type { StoryObj } from '@soroe/soroe';
import { expect, waitFor } from '@soroe/soroe/test';

type Steps = Parameters<NonNullable<StoryObj['play']>>[0];

/** Waits until that many shapes and lines are drawn. */
export const drawnThings =
  (count: number) =>
  async ({ canvas }: Steps): Promise<void> => {
    const drawing = await canvas.findByRole('application', { name: 'Drawing' });
    // The first drawing waits for the engine to load, which takes a while on a busy machine
    await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(count), {
      timeout: 5000,
    });
  };

/** Shows what the drawing can take from elsewhere. */
export async function openAssets({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  // On a phone the list is closed at first
  if (canvas.queryByRole('tab', { name: 'Assets' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('tab', { name: 'Assets' }));
  await canvas.findByRole('region', { name: 'Kits' });
}

/** Takes the newer version of the kit, puts another button of it on the page, and takes that back. */
export async function updateKit(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  await openAssets(steps);
  const update = await canvas.findByRole('button', { name: 'Update “Team parts”' });
  await userEvent.click(update);
  await waitFor(() => expect(update).not.toBeInTheDocument());
  await userEvent.click(canvas.getByRole('button', { name: 'Button' }));
  await drawnThings(5)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
  await drawnThings(4)(steps);
}
