/** What the stories of hard to read texts and of the drawing alone do. */
import { expect, fireEvent, waitFor, within } from '@soroe/soroe/test';

import { itemOf } from './asking';
import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Finds the pale text in the list, and makes it darker. */
export async function fixFaint(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(3)(steps);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Hard to read' }));
  await expect(part.getAllByRole('listitem')).toHaveLength(2);
  await userEvent.click(part.getByRole('button', { name: /^Later/u }));
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  await userEvent.click(text.getByRole('button', { name: 'Fix the color' }));
  const row = await text.findByText(/· AA$/u);
  row.scrollIntoView({ block: 'center' });
}

/** Lets the two cards go by the styles that they nearly look like. */
export async function useStyles(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(5)(steps);
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Nearly a style' }));
  await expect(part.getAllByRole('listitem')).toHaveLength(2);
  await userEvent.click(part.getByRole('button', { name: /→ Soft/u }));
  await waitFor(() => expect(part.getAllByRole('listitem')).toHaveLength(1));
  part.getByRole('listitem').scrollIntoView({ block: 'center' });
}

/** The outlines alone, by their key. */
export async function seeOutlines(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(9)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Shift>}O{/Shift}');
  await waitFor(() => expect(drawing.querySelector('[data-outlines]')).not.toBeNull());
}

/** The dots that a picture of it would have, enlarged. */
export async function seeDots(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(9)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Control>}+++{/Control}');
  await fireEvent.contextMenu(drawing, { clientX: 5, clientY: 5 });
  await userEvent.click(await itemOf(steps, 'Show the pixels'));
  await waitFor(() => expect(drawing.querySelector('.meguri-dots > canvas')).not.toBeNull());
}

/** Ctrl and the backslash leave the drawing alone on the screen. */
export async function hidePanels(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(3)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard(String.raw`{Control>}\{/Control}`);
  await waitFor(() => expect(canvas.queryByRole('button', { name: 'Undo' })).toBeNull());
  await expect(canvas.getByRole('button', { name: 'Show the panels' })).toBeVisible();
}

/** Chooses a card, and asks for a font that is not in the list. */
export async function askForFont(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(3)(steps);
  await openFormat(canvas, userEvent);
  const faint = within(await canvas.findByRole('region', { name: 'Hard to read' }));
  await userEvent.click(faint.getByRole('button', { name: /^Later/u }));
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  await userEvent.selectOptions(text.getByRole('combobox', { name: 'Font' }), 'Another font…');
  const asked = await text.findByRole('group', { name: 'Another font…' });
  const place = within(asked).getByRole('combobox', { name: 'Where it is' });
  await userEvent.selectOptions(place, 'Google Fonts');
  await userEvent.type(within(asked).getByRole('textbox', { name: 'Name of the font' }), 'Lobster');
  asked.scrollIntoView({ block: 'center' });
}
