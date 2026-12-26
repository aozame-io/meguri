/** What the story of a component that asks its copies does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Gives the first copy of the card its own name and picture, and takes its badge away. */
export async function answerCard(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(14)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard(`{Enter}${'{Tab}'.repeat(6)}`);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Component' }));
  // A component on the way there has a field with this name too, but only a copy has the check mark
  const badge = await part.findByRole('checkbox', { name: 'New on the list' });
  const name = part.getByRole('textbox', { name: 'Name' });
  await userEvent.clear(name);
  await userEvent.type(name, 'Sencha');
  await userEvent.click(badge);
  await userEvent.selectOptions(part.getByRole('combobox', { name: 'Picture' }), 'leaf');
  await drawnThings(13)(steps);
  await waitFor(() => expect(drawing).toHaveTextContent('Sencha'));
}
