/** What the story of a badge with words around it does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { unfold, type Steps } from './diagramPanels';

/** Lets the words of the badge go around it. */
export async function writeAround({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const ring = () => drawing.querySelector<SVGElement>('[data-thing="ring"]');
  await waitFor(() => expect(ring()).not.toBeNull(), { timeout: 5000 });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await unfold(canvas, userEvent, 'More about the text');
  const runs = canvas.getByRole('combobox', { name: 'Text direction' });
  await userEvent.selectOptions(runs, 'along');
  await waitFor(() => expect(ring()?.querySelectorAll('text')).toHaveLength(23));
}
