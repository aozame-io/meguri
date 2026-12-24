/** What the stories of styles, corners, shadows and flowing lines do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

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

/** Makes a text style italic, and with it all that goes by it. */
export async function changeStyle({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const slanted = (): number => canvasElement.querySelectorAll('text[font-style="italic"]').length;
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(5));
  await expect(slanted()).toBe(0);
  await openFormat(canvas, userEvent);
  const style = within(await canvas.findByRole('group', { name: 'Heading' }));
  await userEvent.click(style.getByRole('button', { name: 'Italic' }));
  await waitFor(() => expect(slanted()).toBe(4));
}

/** Stops what flows along the lines, and lets it go again. */
export async function stopFlow({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // A ring is drawn as two
  await waitFor(() => expect(drawing.querySelectorAll('path[data-flow]')).toHaveLength(4));
  await userEvent.click(canvas.getByRole('button', { name: 'Stop the flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'still'));
  await userEvent.click(await canvas.findByRole('button', { name: 'Let it flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'on'));
}
