/** What the story of the tool for frames does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';

/** Where in the screen, as parts of its width and its height. */
type Part = readonly [number, number];

/** Puts a screen of a phone on the page by the tool, and draws a picture, a text and a button in it, without choosing the tool by hand. */
export async function drawScreen({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await openFormat(canvas, userEvent);
  drawing.focus();
  await userEvent.keyboard('f');
  const sizes = within(await canvas.findByRole('region', { name: 'Frame' }));
  await userEvent.click(sizes.getByRole('button', { name: 'iPhone SE' }));
  const things = (): Element[] => [...drawing.querySelectorAll('.meguri-paper [data-thing]')];
  await waitFor(() => expect(things()).toHaveLength(1));
  const at = ([x, y]: Part) => {
    const { left, top, width, height } =
      things()[0]?.getBoundingClientRect() ?? drawing.getBoundingClientRect();
    return {
      target: drawing,
      coords: { clientX: left + width * x, clientY: top + height * y },
    };
  };
  const draw = async (letter: string, from: Part, to: Part): Promise<void> => {
    drawing.focus();
    await userEvent.keyboard(letter);
    await userEvent.pointer([
      { keys: '[MouseLeft>]', ...at(from) },
      at([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]),
      at(to),
      { keys: '[/MouseLeft]', ...at(to) },
    ]);
  };
  await draw('r', [0.1, 0.1], [0.9, 0.4]);
  await draw('o', [0.1, 0.5], [0.3, 0.6]);
  await draw('r', [0.1, 0.8], [0.9, 0.9]);
  await waitFor(() => expect(things()).toHaveLength(4));
}
