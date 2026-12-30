/** What the story of the numbers on shapes does. */
import { waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Lets the first two steps change places: the line between them turns around. */
export async function swapNumbered({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const shape = (id: string): Element => {
    const found = drawing.querySelector(`[data-thing="${id}"]`);
    if (found === null) throw new Error(`no ${id}`);
    return found;
  };
  await waitFor(() => shape('pay'));
  await userEvent.click(shape('order'));
  await userEvent.keyboard('{Shift>}');
  await userEvent.click(shape('pay'));
  await userEvent.keyboard('{/Shift}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Line up' }));
  await userEvent.click(await part.findByRole('button', { name: 'Swap places' }));
}
