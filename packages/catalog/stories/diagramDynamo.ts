/** What the story of a design for DynamoDB does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Finds what no key answers, and gives the table an index for it. */
export async function answerWithIndex({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing).toHaveTextContent('Scan'));
  await openFormat(canvas, userEvent);
  const check = within(await canvas.findByRole('region', { name: 'Check of the design' }));
  await expect(check.getByRole('button', { name: /Orders to send.*Scan/u })).toBeVisible();
  // The title of the table, to add a row to it
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  const title = [...drawing.querySelectorAll('[data-thing]')].find(
    (thing) => thing.textContent.trim() === 'Shop',
  );
  if (title === undefined) throw new Error('no table is drawn');
  await userEvent.pointer({ keys: '[MouseLeft]', target: title });
  await userEvent.click(await canvas.findByRole('button', { name: 'Add an index' }));
  const row = await canvas.findByRole('textbox', { name: 'Row' });
  await userEvent.clear(row);
  await userEvent.type(row, 'GSI2: status, orderedAt');
  await waitFor(() => expect(drawing).not.toHaveTextContent('Scan'));
}
