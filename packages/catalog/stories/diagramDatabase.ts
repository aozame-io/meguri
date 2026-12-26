/** What the story of the tables of a database does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Chooses a column in the panel, and lets it refer to another table. */
export async function referToMember({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]').length).toBeGreaterThan(12));
  drawing.focus();
  // The third table comes after the two others and their columns
  await userEvent.keyboard(`{Enter}${'{Tab}'.repeat(8)}`);
  await openFormat(canvas, userEvent);
  // The panel follows what is chosen a moment later, with other parts
  await userEvent.click(await canvas.findByRole('button', { name: 'member_id int' }));
  await waitFor(() => expect(canvas.getByDisplayValue('member_id')).toBeVisible());
  const column = within(canvas.getByRole('region', { name: 'Column' }));
  await userEvent.selectOptions(column.getByRole('combobox', { name: 'Refers to' }), 'members');
  // It gets the type of the key there
  await waitFor(() => expect(column.getByRole('combobox', { name: 'Type' })).toHaveValue('bigint'));
}
