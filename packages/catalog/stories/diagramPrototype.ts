/** What the story of a prototype does that is begun on an empty page. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';
import { openShapes } from './diagramStart';

/** Takes the template from the empty page, and looks at a tea in it. */
export async function beginPrototype({ canvas, userEvent }: Steps): Promise<void> {
  await userEvent.click(await canvas.findByRole('button', { name: 'Insert a template' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Prototype of an app' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  const shown = async (name: string): Promise<void> => {
    await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent(name));
    await waitFor(() => expect(window.querySelectorAll('.meguri-play')).toHaveLength(1));
  };
  await shown('Tea shop');
  await userEvent.click(inside.getByRole('button', { name: /Green tea/u }));
  await waitFor(() => expect(inside.getByRole('status')).not.toHaveTextContent('Tea shop'));
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
}

/** Draws two screens by their names and the line between them, says what is done there, and goes that way. */
export async function nameScreens(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  const things = (): Element[] => [...drawing.querySelectorAll('.meguri-paper [data-thing]')];
  const named = async (name: string, key: string): Promise<void> => {
    const text = await within(drawing).findByRole('textbox');
    await waitFor(() => expect(text).toHaveFocus());
    text.textContent = name;
    text.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await userEvent.keyboard(key);
  };
  const field = await canvas.findByRole('searchbox', { name: 'Find a shape' });
  await userEvent.type(field, 'screen flow');
  await userEvent.click(await canvas.findByRole('button', { name: 'Screen' }));
  await waitFor(() => expect(things()).toHaveLength(1));
  await named('Sign in', '{Tab}');
  await waitFor(() => expect(things()).toHaveLength(3));
  await named('Home', '{Enter}');
  await waitFor(() => expect(within(drawing).queryByRole('textbox', { name: 'Text' })).toBeNull());
  const line = things().at(-1);
  if (line === undefined) throw new Error('no line');
  const { left, top, width, height } = line.getBoundingClientRect();
  const coords = { clientX: left + width / 2, clientY: top + height / 2 };
  await userEvent.pointer([{ keys: '[MouseLeft]', target: line, coords }]);
  await openFormat(canvas, userEvent);
  await userEvent.type(await canvas.findByRole('textbox', { name: 'What is done' }), 'Press it');
  await userEvent.type(canvas.getByRole('textbox', { name: 'Only when' }), 'it worked');
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = await canvas.findByRole('dialog', { name: 'Try the screens' });
  const inside = within(window);
  await userEvent.click(await inside.findByRole('button', { name: 'Press it [it worked]' }));
  await waitFor(() => expect(inside.getByRole('status')).toHaveTextContent('Home'));
  await userEvent.click(inside.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
}
