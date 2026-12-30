/** What the story of effects does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Gives the last card a shadow inside, and mixes it with what is below. */
export async function addEffect({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getByText('Last')).toBeVisible());
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  // The panel may still be that of the card before, which has a button of the same name
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: 'X' })).toHaveValue(340));
  const part = within(await canvas.findByRole('region', { name: 'Effects and mixing' }));
  await userEvent.click(part.getByRole('button', { name: 'Add an effect' }));
  const first = within(await part.findByRole('group', { name: 'Effect 1' }));
  await userEvent.selectOptions(first.getByRole('combobox', { name: 'Kind' }), 'inner');
  const spread = first.getByRole('spinbutton', { name: 'Spread' });
  await userEvent.clear(spread);
  await userEvent.type(spread, '4');
  await waitFor(() => expect(first.getByRole('combobox', { name: 'Kind' })).toHaveValue('inner'));
  const mix = part.getByRole('combobox', { name: 'Mix with below' });
  await userEvent.selectOptions(mix, 'multiply');
  await waitFor(() => expect(mix).toHaveValue('multiply'));
  spread.scrollIntoView({ block: 'center' });
}

/** Makes glass of the last card, whose fill is seen through then. */
export async function makeGlass(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(9)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Effects and mixing' }));
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: 'X' })).toHaveValue(540));
  await userEvent.click(part.getByRole('button', { name: 'Add an effect' }));
  const first = within(await part.findByRole('group', { name: 'Effect 1' }));
  await userEvent.selectOptions(first.getByRole('combobox', { name: 'Kind' }), 'glass');
  const bend = await first.findByRole('spinbutton', { name: /^Bend/u });
  await expect(bend).toHaveValue(50);
  bend.scrollIntoView({ block: 'center' });
}
