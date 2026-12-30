/** What the story of the drawing as XML does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { byText } from './asking';
import type { Steps } from './diagramPanels';

/** Gives a shape another text where the drawing is written as XML. */
export async function writeXml({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getByText('Garden shop')).toBeVisible());
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await byText({ canvas, userEvent }, 'Edit as XML…');
  const window = within(await canvas.findByRole('dialog', { name: 'Edit as XML…' }));
  const field = await window.findByRole('textbox');
  if (!(field instanceof HTMLTextAreaElement)) throw new TypeError('no field');
  const at = field.value.indexOf('Garden shop');
  field.setSelectionRange(at, at + 'Garden shop'.length);
  await userEvent.type(field, 'Tea house', {
    initialSelectionStart: at,
    initialSelectionEnd: at + 'Garden shop'.length,
  });
  await userEvent.click(window.getByRole('button', { name: 'Take the changes' }));
  await waitFor(() => expect(within(drawing).getByText('Tea house')).toBeVisible());
}
