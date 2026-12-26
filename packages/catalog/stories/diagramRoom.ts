/** What the story of long texts does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Lets the text of the second card have one line more. */
export async function giveLines({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getAllByText(/…$/u)).toHaveLength(1));
  await expect(within(drawing).getByText('The Night Bus')).toBeVisible();
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}');
  await openFormat(canvas, userEvent);
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  // The panel is drawn a moment after another card was chosen
  await waitFor(() =>
    expect(text.getByRole('combobox', { name: 'Without room' })).toHaveValue('cut'),
  );
  const field = text.getByRole('spinbutton', { name: 'Most lines (0: any)' });
  const before = within(drawing).getByText(/…$/u).textContent;
  await userEvent.clear(field);
  await userEvent.type(field, '3{Enter}');
  await waitFor(() => expect(within(drawing).getByText(/…$/u).textContent).not.toBe(before));
}
