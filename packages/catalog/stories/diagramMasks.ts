/** What the story of a star that becomes a mask does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Gives the star more corners that are less deep, and cuts the picture to its form. */
export async function maskPicture(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(2)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const form = within(await canvas.findByRole('region', { name: 'Details of the form' }));
  const give = async (name: RegExp, value: string): Promise<void> => {
    const field = form.getByRole('spinbutton', { name });
    await userEvent.clear(field);
    await userEvent.type(field, value);
    await waitFor(() => expect(field).toHaveValue(Number(value)));
  };
  await give(/^Corners/u, '12');
  await give(/^Inner radius/u, '80');
  drawing.focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await userEvent.click(await canvas.findByLabelText('Order and groups', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Mask with the back one' }));
  await waitFor(() => expect(drawing.querySelectorAll('[id^="meguri-cut-"]')).toHaveLength(1));
}
