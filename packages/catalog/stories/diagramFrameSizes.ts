/** What the story of the sizes of frames does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Makes a square post out of the story, by the name of that size. */
export async function sizeFrame(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(12)(steps);
  const story = canvasElement.querySelector('[data-thing="story"]');
  if (story === null) throw new Error('no story');
  await userEvent.click(story);
  await openFormat(canvas, userEvent);
  const place = within(await canvas.findByRole('region', { name: 'Position and size' }));
  const size = place.getByRole('combobox', { name: 'Size of the frame' });
  await expect(size).toHaveDisplayValue('Story');
  await userEvent.selectOptions(size, 'Square post');
  await waitFor(() => expect(place.getByRole('spinbutton', { name: 'Height' })).toHaveValue(1080));
}
