/** What the story of a frame that becomes a grid does. */
import { expect, waitFor } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Lays the cards out in a grid of three columns, and lets the first one go over two of them. */
export async function layInGrid(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(10)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  // The panel follows what is chosen a moment later, with another field
  const field = (): HTMLElement => canvas.getByRole('combobox', { name: 'Direction' });
  await waitFor(() => expect(field()).toHaveValue('row'));
  const way = field();
  await userEvent.selectOptions(way, 'grid');
  const columns = await canvas.findByRole('spinbutton', { name: /^Columns of the grid/u });
  await waitFor(() => expect(columns).toHaveValue(3));
  drawing.focus();
  await userEvent.keyboard('{Tab}');
  const span = await canvas.findByRole('spinbutton', { name: /^Goes over columns/u });
  await userEvent.clear(span);
  await userEvent.type(span, '2');
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: /^Width/u })).toHaveValue(252));
}
