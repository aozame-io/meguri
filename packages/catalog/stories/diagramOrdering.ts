/** What the story of the container that arranges what is in it does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Chooses the container by its title, and a way for what lies in it. */
export async function orderParts({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(await within(drawing).findByText('Parts'));
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Container' }));
  const ways = await part.findByRole('combobox', { name: 'Arrange what is in it' });
  await userEvent.selectOptions(ways, 'treeRight');
  await waitFor(() => expect(ways).toHaveValue('treeRight'));
}
