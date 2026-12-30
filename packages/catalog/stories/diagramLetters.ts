/** What the story of letters that become a shape does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { unfold, type Steps } from './diagramPanels';

/** Makes a shape of the title, whose points can be pulled then. */
export async function formLetters({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const title = () => drawing.querySelector<SVGElement>('[data-thing="title"]');
  await waitFor(() => expect(title()?.querySelector('text')).not.toBeNull(), { timeout: 5000 });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await unfold(canvas, userEvent, 'More about the text');
  await userEvent.click(canvas.getByRole('button', { name: 'Make the letters a shape' }));
  await waitFor(() => expect(title()?.querySelector('text')).toBeNull(), { timeout: 5000 });
  await waitFor(() => expect(title()?.querySelector('path')).not.toBeNull());
}
