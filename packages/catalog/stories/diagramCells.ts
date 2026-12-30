/** What the stories of a page that is a table do. */
import { expect, waitFor } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Goes to the income and puts the largest first, then chooses a few cells to add them up. */
export async function orderRows({ canvas, userEvent }: Steps): Promise<void> {
  const grid = await canvas.findByRole('grid');
  const cell = await canvas.findByRole('textbox', { name: /^A1/u });
  cell.focus();
  await userEvent.keyboard('{ArrowDown}{End}');
  await canvas.findByRole('textbox', { name: /^I2/u });
  await userEvent.click(await canvas.findByRole('button', { name: 'Sort from the largest' }));
  await waitFor(() => expect(grid.textContent).toMatch(/1Item.*2Coffee.*7Total/su));
  await canvas.findByRole('textbox', { name: 'I2 1205' });
  await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
  await canvas.findByText('Count: 3');
}

/** Makes a chart of the table, on a page of its own. */
export async function drawTable({ canvas, userEvent }: Steps): Promise<void> {
  await userEvent.click(await canvas.findByRole('button', { name: 'Make a chart' }));
  await canvas.findByRole('button', { name: 'Open the table' });
}
