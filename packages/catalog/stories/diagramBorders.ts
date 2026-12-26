/** What the story of lines and corners does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

const bottomOf = (of: Element | null | undefined): number =>
  Math.round(of?.getBoundingClientRect().bottom ?? 0);

/** Gives the last card a line inside, and one corner of its own. */
export async function changeBorder({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getByText('Last')).toBeVisible());
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  // The panel follows the selection a moment later
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: 'X' })).toHaveValue(445));
  const part = within(canvas.getByRole('region', { name: 'Line and corners' }));
  await userEvent.click(part.getByText('Line and corners'));
  await waitFor(() => expect(part.getByRole('combobox', { name: 'Line lies' })).toBeVisible());
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Line lies' }), 'inside');
  await userEvent.click(part.getByRole('checkbox', { name: 'A radius for each corner' }));
  const corner = await part.findByRole('spinbutton', { name: 'Bottom right' });
  await userEvent.clear(corner);
  await userEvent.type(corner, '50');
  await expect(part.getByRole('spinbutton', { name: 'Top left' })).toHaveValue(20);
  // It opens little by little, and until then the next part lies over it. getAnimations does not tell of that
  const parts = canvas.getByRole('region', { name: 'Line and corners' }).querySelector('details');
  await waitFor(() => expect(bottomOf(parts)).toBe(bottomOf(parts?.lastElementChild)));
  corner.scrollIntoView({ block: 'center' });
}
