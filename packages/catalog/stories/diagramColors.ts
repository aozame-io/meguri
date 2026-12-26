/** What the story of the colors of a selection does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Makes the three blue buttons green at once. */
export async function swapColor(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Colors in the selection' }));
  const fills = (): (string | null | undefined)[] =>
    ['garden', 'attic', 'lake'].map((id) =>
      drawing.querySelector(`[data-thing="${id}-book"] path`)?.getAttribute('fill'),
    );
  const blue = fills();
  const opener = part.getByRole('button', { name: /^Color 4 \(3×\)/u });
  // A popover of Najimu that is pressed between its drawing and its effects opens empty. They follow the next frame
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve);
    });
  });
  await userEvent.click(opener);
  const swatch = await waitFor(() => part.getByRole('radio', { name: 'Green' }));
  await userEvent.click(swatch);
  await waitFor(() => expect(fills()).not.toEqual(blue));
  await expect(new Set(fills()).size).toBe(1);
  // Escape from a script does not close a popover, and an open one is not always in the same place on a busy machine
  await userEvent.click(opener);
  await waitFor(() => expect(part.queryByRole('radio', { name: 'Green' })).toBeNull());
}
