/** What the story of the paper of a page does, for its play function. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, unfold, type Steps } from './diagramPanels';

/** Gives the page two steps that go on by themselves. */
export async function openSlowly({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('[data-thing]')).not.toBeNull());
  await unfold(canvas, userEvent, 'When the page opens');
  const part = within(await canvas.findByRole('region', { name: 'When the page opens' }));
  await userEvent.click(part.getByRole('button', { name: 'Add a step' }));
  const first = await part.findByRole('combobox', { name: 'Step 1' });
  await userEvent.selectOptions(first, 'Hide slowly');
  await userEvent.click(part.getByRole('button', { name: 'Add a step' }));
  await userEvent.selectOptions(
    await part.findByRole('combobox', { name: 'Step 2' }),
    'Show slowly',
  );
  const again = part.getByRole('checkbox', { name: 'Begin again at the end' });
  await expect(again).toBeChecked();
  await userEvent.click(again);
  await waitFor(() => expect(again).not.toBeChecked());
  again.scrollIntoView({ block: 'center' });
}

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
