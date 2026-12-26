/** What the story of gradients and patterns does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Puts stripes over the last shape. */
export async function addPaint({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const last = () => canvasElement.querySelector('[data-thing="last"]');
  await waitFor(() => expect(last()).not.toBeNull());
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paints over the fill' }));
  await waitFor(() => expect(part.queryByRole('group', { name: 'Paint 1' })).toBeNull());
  await userEvent.click(part.getByRole('button', { name: 'Add a paint' }));
  const paint = within(await part.findByRole('group', { name: 'Paint 1' }));
  await expect(paint.getAllByRole('group')).toHaveLength(2);
  await userEvent.selectOptions(paint.getByRole('combobox', { name: 'Kind' }), 'lines');
  // The fields of the gradient go first, and what is typed into them would go with them
  await waitFor(() => expect(paint.getByRole('spinbutton', { name: /^Gap/u })).toHaveValue(12));
  await userEvent.type(paint.getByRole('spinbutton', { name: /^Angle/u }), '45');
  await waitFor(() => expect(paint.getByRole('spinbutton', { name: /^Angle/u })).toHaveValue(45));
  await expect(paint.queryByRole('group')).toBeNull();
}
