/** What the story of a shape that gets another form does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Makes a hexagon of “Pack it”, which comes after the container and what is in front of it there. */
export async function changeForm({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(13));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}');
  // The menu of the drawing opens the panel with the list
  const item = { name: 'Change the shape', hidden: true };
  const asked = await canvas.findByRole('menuitem', item);
  asked.click();
  const part = within(await canvas.findByRole('region', { name: 'Shape' }));
  await userEvent.click(await part.findByRole('button', { name: 'Hexagon' }));
  await waitFor(() => expect(canvas.getByText(/^Hexagon “Pack it”/u)).toBeInTheDocument());
}
