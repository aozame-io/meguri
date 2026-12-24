/** What the story of corners and shadows does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Chooses the card, and takes its shadow away for a moment: it comes back as it was. */
export async function switchShadow(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await expect(await canvas.findByRole('spinbutton', { name: /^Corner radius/u })).toHaveValue(16);
  const softEdges = (): number => drawing.querySelectorAll('feGaussianBlur').length;
  await userEvent.click(canvas.getByRole('checkbox', { name: 'Shadow' }));
  await waitFor(() => expect(softEdges()).toBe(1));
  await userEvent.click(canvas.getByRole('checkbox', { name: 'Shadow' }));
  await waitFor(() => expect(softEdges()).toBe(2));
  await expect(await canvas.findByRole('spinbutton', { name: 'Shadow blur' })).toHaveValue(24);
}
