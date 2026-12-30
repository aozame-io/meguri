/** What the story of lengths with a name does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { openFormat, type Steps } from './diagramPanels';

/** Gives all cards more room by changing one length, and takes it back. */
export async function changeRoom(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const heights = (): number[] =>
    ['garden', 'attic', 'lake'].map((id) => {
      const path = drawing.querySelector<SVGPathElement>(`[data-thing="${id}"] path`);
      return Math.round(path?.getBBox().height ?? 0);
    });
  await expect(heights()).toEqual([164, 164, 164]);
  await openFormat(canvas, userEvent);
  const space = within(await canvas.findByRole('group', { name: 'Space' }));
  const length = space.getByRole('spinbutton', { name: 'Length' });
  await userEvent.clear(length);
  await userEvent.type(length, '24');
  // Two sides and two gaps, each longer by 8
  await waitFor(() => expect(heights()).toEqual([196, 196, 196]));
  await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(heights()).toEqual([164, 164, 164]));
  // The height of a card goes by its content, and its width can have a name
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  const opener = await canvas.findByLabelText('Length for “Width”', { selector: 'summary' });
  await userEvent.click(opener);
  const menu = within(opener.closest('details') ?? drawing);
  await userEvent.click(menu.getByRole('menuitem', { name: 'Make a style' }));
  const name = await canvas.findByRole('textbox', { name: 'Name of the style “Length 3”' });
  await userEvent.clear(name);
  await userEvent.type(name, 'Card{Enter}');
  await waitFor(() => expect(canvas.getByLabelText('Card', { selector: 'summary' })).toBeVisible());
}
