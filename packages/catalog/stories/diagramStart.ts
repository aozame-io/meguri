/** What the story of the first button does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { askFirst } from './asking';
import { openFormat, type Steps } from './diagramPanels';

/** Puts a shape on the empty page, writes on it at once, gives it a color by its code, and makes a component of it. */
export async function startButton(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // In a narrow place the list is closed once the drawing is there
  await waitFor(() => expect(drawing.querySelector('svg')).not.toBeNull());
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  const isListed = (): boolean => canvas.queryByRole('tab', { name: 'Shapes' }) !== null;
  if (!isListed()) await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Rounded rectangle' }));
  await waitFor(() => expect(drawing).toHaveFocus());
  await userEvent.keyboard('Order');
  await userEvent.keyboard('{Escape}');
  await openFormat(canvas, userEvent);
  const look = within(await canvas.findByRole('region', { name: 'Look' }));
  await userEvent.click(look.getByRole('button', { name: /^Fill/u }));
  const code = await waitFor(() => look.getByRole('textbox', { name: 'Color code' }));
  await userEvent.clear(code);
  await userEvent.type(code, '#d9f2e3');
  await waitFor(() =>
    expect(drawing.querySelector('[data-thing] path')).toHaveAttribute(
      'fill',
      expect.stringContaining('#d9f2e3'),
    ),
  );
  await userEvent.keyboard('{Escape}');
  await askFirst(steps, 'Make a component');
  await canvas.findByRole('region', { name: 'Component' });
}
