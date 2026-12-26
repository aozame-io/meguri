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
  // Typed sooner than the panel is drawn anew, a digit is lost
  await waitFor(() => expect(paint.getByRole('spinbutton', { name: /^Gap/u })).toHaveValue(12));
  const angle = paint.getByRole('spinbutton', { name: /^Angle/u });
  await userEvent.type(angle, '45');
  await expect(paint.queryByRole('group')).toBeNull();
  // Focus scrolled the panel while it was still being laid out
  angle.scrollIntoView({ block: 'center' });
}
