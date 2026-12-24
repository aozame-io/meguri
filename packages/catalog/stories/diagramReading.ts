/** What the stories of a drawing that is read do. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import type { Steps } from './diagramPanels';

/** Enter chooses the first shape, which a screen reader then says. */
export async function chooseFirst(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() =>
    expect(canvas.getByText('Ellipse “Open the app”, 1 of 12')).toBeInTheDocument(),
  );
}

/** Opens the panel with the CSS, and chooses the card. */
export async function readCard(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Measures and CSS' }));
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await expect(await canvas.findByText(/display: flex;/u)).toBeVisible();
}

/** What only looks at a drawing has no buttons that change it. */
export async function findNoUndo({ canvas }: Steps): Promise<void> {
  await canvas.findByRole('button', { name: 'Zoom in' });
  await expect(canvas.queryByRole('button', { name: 'Undo' })).toBeNull();
}
