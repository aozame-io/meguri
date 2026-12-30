/** What the story of the screens that remember does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Nothing can be ordered at first; then two packs in gift paper are. */
export async function orderTwo(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const shown = async (name: string): Promise<void> => {
    await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent(name));
    await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
  };
  const press = async (name: string): Promise<void> => {
    await userEvent.click(
      within(await inside.findByRole('group', { name: 'Green tea' })).getByRole('button', { name }),
    );
  };
  const tea = await inside.findByRole('group', { name: 'Green tea' });
  await waitFor(() =>
    expect(
      within(tea).getByRole('button', { name: 'Order' }).getBoundingClientRect().width,
    ).toBeGreaterThan(20),
  );
  await press('Order');
  await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent('Your cart is empty'));
  await userEvent.click(inside.getByRole('button', { name: 'Back' }));
  await shown('Green tea');
  await press('One more');
  await press('One more');
  await press('One more');
  await press('One less');
  await press('Wrap as a gift');
  await waitFor(() => expect(window).toHaveTextContent('With a red ribbon'));
  await press('Order');
  await shown('Thank you!');
  await expect(await inside.findByRole('group', { name: 'Thank you!' })).toHaveTextContent('2');
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
}

/** Lets a button do a sum, under a condition with two parts. */
export async function writeSum(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(12)(steps);
  const more = canvasElement.querySelector('[data-thing="more"]');
  if (more === null) throw new Error('no button');
  await userEvent.click(more);
  await openFormat(canvas, userEvent);
  const does = within(await canvas.findByRole('group', { name: 'Does 1' }));
  await userEvent.selectOptions(does.getByRole('combobox', { name: 'Does' }), 'Works out a value');
  const write = async (text: string, at: number): Promise<void> => {
    const field = await waitFor(() => {
      const found = does.getAllByRole('textbox', { name: 'Expression' })[at];
      if (found === undefined) throw new Error('no field');
      return found;
    });
    await userEvent.clear(field);
    await userEvent.type(field, text);
  };
  await write('(Packs + 1) * 2', 0);
  await waitFor(() => expect(does.getByText('Now: 2')).toBeVisible());
  await userEvent.selectOptions(
    does.getByRole('combobox', { name: 'Only if' }),
    'A condition you write',
  );
  await write('Packs < 9 and not {{Wrapped as a gift}', 1);
  const now = await does.findByText('Now: yes');
  now.scrollIntoView({ block: 'center' });
}
