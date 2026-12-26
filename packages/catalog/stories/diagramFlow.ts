/** What the story of the first flow chart does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';
import { openShapes } from './diagramStart';

/** Puts a question on the page, adds the step after it with the keyboard, and writes the answer on the line between them. */
export async function askInFlow(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  const drawn = (count: number): Promise<void> =>
    waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(count));
  await userEvent.click(await canvas.findByRole('button', { name: 'Diamond' }));
  await drawn(1);
  await waitFor(() => expect(drawing.contains(document.activeElement)).toBe(true));
  const write = async (text: string): Promise<void> => {
    const field = await within(drawing).findByRole('textbox');
    await waitFor(() => expect(field).toHaveFocus());
    // The simulated keyboard does not write into a field that is no `input`
    field.textContent = text;
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(drawing).toHaveTextContent(text));
  };
  await userEvent.keyboard('{Enter}');
  await write('Is it in stock?');
  await userEvent.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}');
  await drawn(3);
  await userEvent.keyboard('{Enter}');
  await write('Send it');
  // Between the question and the step after it
  const [question, step] = [...drawing.querySelectorAll('[data-thing]')]
    .filter((thing) => thing.textContent.trim() !== '')
    .map((thing) => thing.getBoundingClientRect());
  if (question === undefined || step === undefined) throw new Error('nothing is drawn');
  const coords = {
    clientX: question.left + question.width / 2,
    clientY: (question.bottom + step.top) / 2,
  };
  const pressed = (): { keys: string; target: Element; coords: typeof coords } => ({
    keys: '[MouseLeft]',
    target: document.elementFromPoint(coords.clientX, coords.clientY) ?? drawing,
    coords,
  });
  await userEvent.pointer([pressed()]);
  await waitFor(() => expect(drawing.querySelector('[data-bend] rect')).not.toBeNull());
  const handle = drawing.querySelector('[data-bend] rect') ?? drawing;
  await userEvent.pointer([{ keys: '[MouseLeft][MouseLeft]', target: handle, coords }]);
  await write('Yes');
  await drawn(3);
}
