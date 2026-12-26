/** What the story of the paper of a page does, for its play function. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Turns the sheets, and looks that the drawing takes only one. */
export async function turnSheets({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('[data-part="sheet-cuts"]')).not.toBeNull());
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Paper and background' }));
  await expect(part.getByRole('combobox', { name: 'Behind the drawing' })).toHaveDisplayValue(
    'Frame',
  );
  const height = part.getByRole('spinbutton', { name: /^Height of the sheet/u });
  await expect(height).toHaveDisplayValue('297');
  await userEvent.click(part.getByRole('button', { name: 'Turn the sheet' }));
  await waitFor(() => expect(height).toHaveDisplayValue('210'));
}
