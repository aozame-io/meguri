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
