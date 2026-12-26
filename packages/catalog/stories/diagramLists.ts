/** What the story of lists does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Makes a list of the lines on the second card. */
export async function makeList({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getByText('Water')).toBeVisible());
  await expect(within(drawing).getByText('3.')).toBeVisible();
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}');
  await openFormat(canvas, userEvent);
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  const button = text.getByRole('button', { name: 'List with dots' });
  await userEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
  await waitFor(() => expect(within(drawing).getAllByText('•')).toHaveLength(3));
}
