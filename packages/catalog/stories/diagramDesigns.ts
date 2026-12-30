/** What the stories of designs for DynamoDB and MongoDB do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

type Case = {
  /** The call that reads everything. */
  readonly scan: string;
  /** What the card is called that gets the index, and the button for that. */
  readonly card: string;
  readonly button: string;
  readonly index: string;
};
/** Finds what nothing answers, and writes an index for it. */
const answered =
  ({ scan, card, button, index }: Case) =>
  async ({ canvas, userEvent }: Steps): Promise<void> => {
    const drawing = await canvas.findByRole('application', { name: 'Drawing' });
    await waitFor(() => expect(drawing).toHaveTextContent(scan));
    await openFormat(canvas, userEvent);
    const check = within(await canvas.findByRole('region', { name: 'Check of the design' }));
    await expect(
      check.getByRole('button', { name: new RegExp(`Orders to send.*${scan}`, 'u') }),
    ).toBeVisible();
    // The title of the card, to add a row to it
    drawing.focus();
    await userEvent.keyboard('{Enter}');
    const title = [...drawing.querySelectorAll('[data-thing]')].find(
      (thing) => thing.textContent.trim() === card,
    );
    if (title === undefined) throw new Error('no such card is drawn');
    await userEvent.pointer({ keys: '[MouseLeft]', target: title });
    await userEvent.click(await canvas.findByRole('button', { name: button }));
    const row = await canvas.findByRole('textbox', { name: 'Row' });
    await userEvent.clear(row);
    await userEvent.type(row, index);
    await waitFor(() => expect(drawing).not.toHaveTextContent(scan));
  };

export const answerWithIndex = answered({
  scan: 'Scan',
  card: 'Shop',
  button: 'Add an index',
  index: 'GSI2: status, orderedAt',
});
export const answerInMongo = answered({
  scan: 'COLLSCAN',
  card: 'orders',
  button: 'Add a row',
  index: 'index status, orderedAt',
});
