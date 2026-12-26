/** What the story of an organization chart does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Puts the people of a list in the order of a chart, with less room between them. */
export async function makeChart({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const topOf = (name: string): number =>
    within(drawing).getByText(name).getBoundingClientRect().top;
  await waitFor(() => expect(within(drawing).getByText('Mina')).toBeVisible());
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Arrange by the lines' }));
  const gap = part.getByRole('spinbutton', { name: 'Space between' });
  await userEvent.clear(gap);
  await userEvent.type(gap, '30');
  await userEvent.click(part.getByRole('button', { name: 'Organization chart' }));
  // Those that nobody answers to stand one under the other
  await waitFor(() => expect(topOf('Jun')).toBeGreaterThan(topOf('Nao')));
  await expect(topOf('Yui')).toBeLessThan(topOf('Aoi'));
}
