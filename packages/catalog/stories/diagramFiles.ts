/** What the stories of the File menu do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import type { Steps } from './diagramPanels';

/** Asks for a picture with nothing behind it, and closes the window again. */
export async function makePicture({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Picture with settings…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Picture with settings…' }));
  await userEvent.selectOptions(
    await window.findByRole('combobox', { name: 'Behind it' }),
    'Transparent',
  );
  await userEvent.selectOptions(window.getByRole('combobox', { name: 'Size' }), '4×');
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent(/px$/u));
  await userEvent.click(window.getByRole('button', { name: 'Cancel' }));
}

/** Lays the drawing on two sheets of A3, side by side, and closes the window without printing. */
export async function layOnPaper({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Print or save as PDF…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Print or save as PDF…' }));
  await userEvent.selectOptions(await window.findByRole('combobox', { name: 'Paper' }), 'A3');
  await userEvent.selectOptions(
    await window.findByRole('combobox', { name: 'Size' }),
    'Fit the width',
  );
  await userEvent.selectOptions(window.getByRole('combobox', { name: 'Pages' }), 'This page');
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent(/^\d+ sheets$/u));
  await userEvent.click(window.getByRole('button', { name: 'Cancel' }));
}

/** Writes another color into the look of the first shape. */
export async function writeLook({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelector('[data-thing]')).not.toBeNull());
  // The focus brings all of the drawing in sight, and a scroll would close the menu: it is over with the next frame
  drawing.focus();
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  const thing = drawing.querySelector('[data-thing]');
  if (thing === null) throw new Error('nothing is drawn');
  const { left, top, width, height } = thing.getBoundingClientRect();
  const coords = { clientX: left + width / 2, clientY: top + height / 2 };
  await userEvent.pointer({ keys: '[MouseRight]', target: thing, coords });
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit the look as text…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Edit the look as text…' }));
  const field = await window.findByRole<HTMLTextAreaElement>('textbox', { name: 'Look' });
  await waitFor(() => expect(field.value).toContain('ellipse;'));
  await userEvent.type(field, '{Control>}{End}{/Control}{Enter}fillColor=#f8cecc;');
  await userEvent.click(window.getByRole('button', { name: 'Change the look' }));
  await waitFor(() =>
    expect(drawing.querySelector('.meguri-paper')?.innerHTML).toContain('#f8cecc'),
  );
}
