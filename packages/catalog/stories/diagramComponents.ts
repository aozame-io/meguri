/** What the stories of components do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Rounds the button that is a component, and with it those in all cards. Then one card gets the other variant. */
export async function changeComponent({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(14));
  const buttons = (): (string | null | undefined)[] =>
    ['buy', 'card-buy', 'cup-buy', 'tray-buy'].map((id) =>
      canvasElement.querySelector(`[data-thing="${id}"] path`)?.getAttribute('d'),
    );
  const [before] = buttons();
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await waitFor(() => expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveValue('Button'));
  await userEvent.click(await canvas.findByRole('checkbox', { name: 'Rounded corners' }));
  await waitFor(() => expect(buttons()[0]).not.toBe(before));
  await expect(new Set(buttons()).size).toBe(1);
  const last = canvasElement.querySelector('[data-thing="tray-buy"]');
  if (last === null) throw new Error('the last card has a button');
  await userEvent.click(last);
  const variant = await canvas.findByRole('combobox', { name: 'Variant of “Button”' });
  await userEvent.selectOptions(variant, 'Sold out');
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-thing="tray-buy"]')).toHaveTextContent('Sold out'),
  );
}

/** Turns one of the switches on, and goes on to the next screen. */
export async function trySwitches({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(await canvas.findByRole('button', { name: 'Try the screens' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Try the screens' }));
  const screen = within(await window.findByRole('group', { name: 'Settings' }));
  const [first] = await screen.findAllByRole('button', { name: 'Switch Off' });
  if (first === undefined) throw new Error('there are two switches');
  await userEvent.click(first);
  await waitFor(() => expect(first).toHaveAccessibleName('Switch On'));
  await expect(screen.getAllByRole('button', { name: 'Switch Off' })).toHaveLength(1);
  await userEvent.click(screen.getByRole('button', { name: 'Saved' }));
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent('Saved'));
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
}

/** Makes the button of the second window large, then one that cannot be pressed: it stays large. */
export async function chooseSize(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(8)(steps);
  const button = canvasElement.querySelector('[data-thing="second-button"]');
  if (button === null) throw new Error('the second window has a button');
  await userEvent.click(button);
  await openFormat(canvas, userEvent);
  const choose = async (name: string, value: string): Promise<void> => {
    await userEvent.selectOptions(await canvas.findByRole('combobox', { name }), value);
    await waitFor(() => expect(canvas.getByRole('combobox', { name })).toHaveValue(value));
  };
  await choose('Size', 'Large');
  await choose('State', 'Disabled');
  await expect(canvas.getByRole('combobox', { name: 'Size' })).toHaveValue('Large');
}
