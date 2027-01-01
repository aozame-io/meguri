/** What the stories of trees do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Puts the people of a list in the order of a chart, with less room between them. */
export async function makeChart({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const topOf = (name: string): number =>
    within(drawing).getByText(name).getBoundingClientRect().top;
  await waitFor(() => expect(within(drawing).getByText('Mina')).toBeVisible());
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Arrange by the lines' }));
  const gap = part.getByRole('spinbutton', { name: 'Space between' });
  await userEvent.clear(gap);
  await userEvent.type(gap, '30');
  await userEvent.click(part.getByRole('button', { name: 'Organization chart' }));
  // Those that nobody answers to stand one under the other
  await waitFor(() => expect(topOf('Jun')).toBeGreaterThan(topOf('Nao')));
  await expect(topOf('Yui')).toBeLessThan(topOf('Aoi'));
}

/** Three more people without the pointer: one beside the last, one under that, and one beside this. */
export async function growTree({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getByText('Build')).toBeVisible());
  drawing.focus();
  await userEvent.keyboard('{Enter}{Alt>}{ArrowDown}{/Alt}');
  const write = async (text: string): Promise<void> => {
    await userEvent.keyboard('{F2}');
    const field = await within(drawing).findByRole('textbox');
    await waitFor(() => expect(field).toHaveFocus());
    // The simulated keyboard does not write into a field that is no `input`
    field.textContent = text;
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(drawing).getByText(text)).toBeVisible());
  };
  await userEvent.keyboard('{Alt>}{Shift>}{Enter}{/Shift}{/Alt}');
  await write('Test');
  await userEvent.keyboard('{Alt>}{Enter}{/Alt}');
  await write('By hand');
  await userEvent.keyboard('{Alt>}{Shift>}{Enter}{/Shift}{/Alt}');
  await write('By machine');
  const leftOf = (name: string): number =>
    within(drawing).getByText(name).getBoundingClientRect().left;
  await waitFor(() => expect(leftOf('By machine')).toBeGreaterThan(leftOf('By hand')));
  await expect(leftOf('Test')).toBeGreaterThan(leftOf('Build'));
}

/** A mind map from an empty page with Tab and Enter alone, and one of its branches folded away. */
export async function growMind({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(await canvas.findByRole('button', { name: 'Make a mind map' }));
  // Another one waits out of sight for the first letter on a chosen shape
  const open = (): HTMLElement | null => drawing.querySelector<HTMLElement>('.meguri-field');
  const write = async (text: string): Promise<void> => {
    const field = await waitFor(() => {
      const found = open();
      if (found === null) throw new Error('no field is open');
      return found;
    });
    await waitFor(() => expect(field).toHaveFocus());
    field.textContent = text;
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(open()).toBeNull());
    await waitFor(() => expect(within(drawing).getByText(text)).toBeVisible());
  };
  await write('A weekend trip');
  await userEvent.keyboard('{Tab}');
  await write('Where to');
  await userEvent.keyboard('{Enter}');
  await write('Money');
  await userEvent.keyboard('{Enter}');
  await write('What to eat');
  await userEvent.keyboard('{Enter}');
  await write('What to bring');
  await userEvent.keyboard('{Tab}');
  await write('Camera');
  await userEvent.keyboard('{Enter}');
  await write('Umbrella');
  const leftOf = (name: string): number =>
    within(drawing).getByText(name).getBoundingClientRect().left;
  await expect(leftOf('Where to')).toBeGreaterThan(leftOf('A weekend trip'));
  await expect(leftOf('Money')).toBeLessThan(leftOf('A weekend trip'));
  // Back to the middle, and over to the first branch
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}{Shift>}{Tab}{/Shift}{ArrowRight}{Tab}');
  await write('The sea');
  await userEvent.keyboard('{Enter}');
  await write('The mountains');
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}{Control>}.{/Control}');
  await waitFor(() => expect(within(drawing).queryByText('The sea')).toBeNull());
  await userEvent.keyboard('{Shift>}[Digit1]{/Shift}');
  await waitFor(() =>
    expect(leftOf('Camera')).toBeGreaterThan(drawing.getBoundingClientRect().left),
  );
}
