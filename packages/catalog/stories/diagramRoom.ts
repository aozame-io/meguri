/** What the story of long texts does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Lets the text of the second card have one line more. */
export async function giveLines({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(within(drawing).getAllByText(/…$/u)).toHaveLength(1));
  await expect(within(drawing).getByText('The Night Bus')).toBeVisible();
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}');
  await openFormat(canvas, userEvent);
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  // The panel is drawn a moment after another card was chosen
  await waitFor(() =>
    expect(text.getByRole('combobox', { name: 'Without room' })).toHaveValue('cut'),
  );
  const field = text.getByRole('spinbutton', { name: 'Most lines (0: any)' });
  const before = within(drawing).getByText(/…$/u).textContent;
  await userEvent.clear(field);
  await userEvent.type(field, '3{Enter}');
  await waitFor(() => expect(within(drawing).getByText(/…$/u).textContent).not.toBe(before));
}

/** Shows the figures of the last card in small capitals too, and thicker. */
export async function giveForms(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  const small = await text.findByRole('checkbox', { name: 'Small capitals' });
  await expect(text.getByRole('checkbox', { name: 'Figures of one width' })).toBeChecked();
  await userEvent.click(small);
  await waitFor(() => expect(small).toBeChecked());
  await userEvent.selectOptions(text.getByRole('combobox', { name: 'Weight' }), 'Bold');
  small.scrollIntoView();
}

/** Opens what there is beside the list of fonts. */
export async function openFonts(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const text = within(await canvas.findByRole('region', { name: 'Text' }));
  await userEvent.selectOptions(text.getByRole('combobox', { name: 'Font' }), 'Noto Serif JP');
  await waitFor(() =>
    expect(text.getByRole('combobox', { name: 'Font' })).toHaveValue('Noto Serif JP'),
  );
  const more = text.getByLabelText('More about the font', { selector: 'summary' });
  more.scrollIntoView();
  await userEvent.click(more);
  await expect(await canvas.findByText('Open a font file…')).toBeVisible();
  await userEvent.keyboard('{Escape}');
}
/** Chooses the sign, and reads what its font lacks. */
export async function seeLetters(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(1)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await expect(await canvas.findByText(/^Not in it: /u)).toHaveTextContent('chm');
}
