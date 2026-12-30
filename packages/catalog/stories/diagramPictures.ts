/** What the story of pictures in frames does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, unfold, type Steps } from './diagramPanels';
import { htmlCard } from './sampleHtml';

/** Pastes a card written in HTML, then gives it another color and more room. */
export async function drawHtmlCard({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.paste(htmlCard('#b45309', 260));
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the HTML' }));
  const dialog = within(await canvas.findByRole('dialog', { name: 'Edit the HTML' }));
  const field = dialog.getByRole('textbox', { name: /^HTML/u });
  await userEvent.clear(field);
  await userEvent.click(field);
  await userEvent.paste(htmlCard('#15803d', 320));
  await userEvent.click(dialog.getByRole('button', { name: 'Draw again' }));
  await waitFor(() => expect(canvas.getByRole('spinbutton', { name: /^Width/u })).toHaveValue(360));
}

/** Lets the picture that is cut show more to its left, with all of it seen around the frame for a while. */
export async function cropHills(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Picture' }));
  await userEvent.click(part.getByRole('button', { name: 'Crop' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-part="whole"]')).toHaveLength(1));
  const left = part.getByRole('spinbutton', { name: /^Cut off left/u });
  // The field follows the chosen picture a moment after it is drawn
  await waitFor(() => expect(left).toHaveValue(10));
  await userEvent.clear(left);
  await userEvent.type(left, '4');
  await waitFor(() =>
    expect(drawing.querySelector('[data-thing="cut"] > svg')?.getAttribute('width')).toBe('270'),
  );
  await userEvent.click(part.getByRole('button', { name: 'Finish cropping' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-part="whole"]')).toHaveLength(0));
  // As an old photo
  await unfold(canvas, userEvent, 'Light and color');
  const color = await part.findByRole('spinbutton', { name: /^Saturation/u });
  await userEvent.clear(color);
  await userEvent.type(color, '-70');
  await waitFor(() =>
    expect(drawing.querySelectorAll('[data-thing="cut"] feColorMatrix')).toHaveLength(1),
  );
}
