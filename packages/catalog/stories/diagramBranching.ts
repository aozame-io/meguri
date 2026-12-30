import { expect, waitFor } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

type Place = readonly [number, number];

/** Draws a trunk with the pen, and from its points two branches that belong to the same shape. */
export async function drawBranches({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const { left, top, width, height } = drawing.getBoundingClientRect();
  const line = async (...places: Place[]): Promise<void> => {
    drawing.focus();
    await userEvent.keyboard('p');
    await userEvent.pointer(
      places.map(([x, y]) => ({
        keys: '[MouseLeft]',
        target: drawing,
        coords: { clientX: left + width / 2 + x, clientY: top + height / 2 + y },
      })),
    );
    await userEvent.keyboard('{Enter}');
  };
  await line([0, 90], [0, 30], [0, -30], [0, -90]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(1));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(drawing.querySelectorAll('[data-knot]')).toHaveLength(4));
  await line([0, 30], [80, -30]);
  await line([0, -30], [-70, -80]);
  await waitFor(() => expect(drawing.querySelectorAll('[data-knot]')).toHaveLength(8));
  await expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(1);
}
