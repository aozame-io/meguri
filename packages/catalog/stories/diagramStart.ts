/** What the story of the first button does. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { askFirst } from './asking';
import { openFormat, type Steps } from './diagramPanels';

/** The list of shapes, which a narrow place closes once the drawing is there. */
export async function openShapes({ canvas, userEvent }: Steps): Promise<HTMLElement> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('svg')).not.toBeNull());
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  if (canvas.queryByRole('tab', { name: 'Shapes' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  return drawing;
}

/** Puts a shape on the empty page, writes on it at once, gives it a color by its code and that color a name, and makes a component of it. */
export async function startButton(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  await userEvent.click(await canvas.findByRole('button', { name: 'Rounded rectangle' }));
  await waitFor(() => expect(drawing.contains(document.activeElement)).toBe(true));
  await userEvent.keyboard('Order');
  await userEvent.keyboard('{Escape}');
  await openFormat(canvas, userEvent);
  const look = within(await canvas.findByRole('region', { name: 'Look' }));
  await userEvent.click(look.getByRole('button', { name: /^Fill/u }));
  const code = await waitFor(() => look.getByRole('textbox', { name: 'Color code' }));
  await userEvent.clear(code);
  await userEvent.type(code, '#d9f2e3');
  await waitFor(() =>
    expect(drawing.querySelector('[data-thing] path')).toHaveAttribute(
      'fill',
      expect.stringContaining('#d9f2e3'),
    ),
  );
  await userEvent.keyboard('{Escape}');
  const styles = within(await canvas.findByRole('region', { name: 'Styles' }));
  await userEvent.click(styles.getByLabelText('Make a style', { selector: 'summary' }));
  await userEvent.click(await styles.findByRole('menuitem', { name: 'Fill' }));
  await waitFor(() => expect(styles.getByRole('textbox')).toHaveFocus());
  await userEvent.keyboard('Brand');
  await waitFor(() => expect(styles.getAllByRole('option', { name: 'Brand' })).not.toHaveLength(0));
  await askFirst(steps, 'Make a component');
  await canvas.findByRole('region', { name: 'Component' });
}

/** Puts a screen and a dialog on the page, and draws a line from one to the other, which shows the dialog on top. */
export async function layDialog(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  const drawn = (count: number): Promise<void> =>
    waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(count));
  const put = async (name: string): Promise<void> => {
    await openShapes(steps);
    const field = canvas.getByRole('searchbox', { name: 'Find a shape' });
    await userEvent.clear(field);
    await userEvent.type(field, 'prototype');
    await userEvent.click(await canvas.findByRole('button', { name }));
  };
  await put('Tablet screen');
  await drawn(1);
  await put('Dialog');
  await drawn(2);
  await userEvent.click(canvas.getByRole('button', { name: 'Draw a line' }));
  const [from, to] = Array.from(drawing.querySelectorAll('[data-thing]'), (thing) => {
    const { left, top, width, height } = thing.getBoundingClientRect();
    return { thing, coords: { clientX: left + width / 2, clientY: top + height / 2 } };
  });
  if (from === undefined || to === undefined) return;
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: from.thing, coords: from.coords },
    { target: drawing, coords: to.coords },
    { keys: '[/MouseLeft]', target: drawing, coords: to.coords },
  ]);
  await drawn(3);
  await openFormat(canvas, userEvent);
  const next = await canvas.findByRole('combobox', { name: 'The next screen' });
  await expect(next).toHaveValue('over');
}

/** Looks for a screen in the list, puts it on the page, makes a copy with a name of its own, and puts a button into that. */
export async function layScreens(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await openShapes(steps);
  const drawn = (count: number): Promise<void> =>
    waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(count));
  await userEvent.type(canvas.getByRole('searchbox', { name: 'Find a shape' }), 'iphone');
  await userEvent.click(await canvas.findByRole('button', { name: 'Phone screen' }));
  await drawn(1);
  await waitFor(() => expect(drawing.contains(document.activeElement)).toBe(true));
  await userEvent.keyboard('{Control>}d{/Control}');
  await drawn(2);
  await userEvent.dblClick(within(drawing).getByText('Phone screen 2'));
  await waitFor(() => expect(within(drawing).getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Checkout{Enter}');
  await waitFor(() => expect(drawing).toHaveTextContent('Checkout'));
  await openShapes(steps);
  const field = (): HTMLElement => canvas.getByRole('searchbox', { name: 'Find a shape' });
  await userEvent.clear(field());
  await userEvent.type(field(), 'button');
  await userEvent.click(await canvas.findByRole('button', { name: 'Rounded rectangle' }));
  await drawn(3);
  // A text is written at once, and is as wide as that
  await openShapes(steps);
  await userEvent.clear(field());
  await userEvent.click(await canvas.findByRole('button', { name: 'Text' }));
  const text = await within(drawing).findByRole('textbox');
  await waitFor(() => expect(text).toHaveFocus());
  await userEvent.keyboard('Order your coffee here{Escape}');
  await drawn(4);
  // From what lies in the screen out to the screen itself
  const frame = (): string | null | undefined =>
    drawing.querySelector('[data-part="frame"]')?.getAttribute('points');
  const before = frame();
  await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
  await waitFor(() => expect(frame()).not.toBe(before));
  // They can be tried at once, and the window says how to go on
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Try the screens' }));
  await window.findByText(/take a screen from “A press leads to”/u);
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
}
