/** What the stories of the File menu do. */
import { expect, waitFor, within } from '@soroe/soroe/test';

import { askFirst } from './asking';
import type { Steps } from './diagramPanels';

/** Asks for a picture with nothing behind it, and closes the window again. */
export async function makePicture({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Export (PNG, SVG, HTML)…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Export (PNG, SVG, HTML)…' }));
  // Only the kind is asked for at first
  await userEvent.click(await window.findByText('More settings'));
  await userEvent.selectOptions(
    await window.findByRole('combobox', { name: 'Behind it' }),
    'Transparent',
  );
  await userEvent.selectOptions(window.getByRole('combobox', { name: 'Size' }), '4×');
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent(/px$/u));
  await userEvent.click(window.getByRole('button', { name: 'Cancel' }));
}

/** Asks for an SVG that is dark on a dark screen, and leaves the window as it is opened: with the kind of file alone. */
export async function makeLiveSvg({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Export (PNG, SVG, HTML)…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Export (PNG, SVG, HTML)…' }));
  await userEvent.selectOptions(await window.findByRole('combobox', { name: 'File' }), 'SVG');
  await userEvent.click(window.getByText('More settings'));
  await userEvent.selectOptions(
    window.getByRole('combobox', { name: 'Colors for' }),
    'The screen of the reader',
  );
  await expect(window.getByRole('button', { name: 'Copy the code' })).toBeVisible();
  await userEvent.click(window.getByRole('button', { name: 'Cancel' }));
}

/** Looks at the screens as a page of the web before they are downloaded. */
export async function buildScreens({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Export (PNG, SVG, HTML)…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Export (PNG, SVG, HTML)…' }));
  await userEvent.selectOptions(
    await window.findByRole('combobox', { name: 'File' }),
    'HTML/CSS/JS',
  );
  const built = await window.findByTitle<HTMLIFrameElement>('Preview');
  // It is built after the window is there
  await waitFor(() => expect(built.srcdoc).toContain('Green tea, 2 boxes</button>'));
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

/** Types another step into the text beside the drawing, which grows by it. */
export async function writeBeside({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await canvas.findByRole('navigation', { name: 'Pages' });
  // On a phone only the menu has it
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit as text' }));
  const field = await canvas.findByRole<HTMLTextAreaElement>('textbox', { name: 'Text' });
  // The drawing can come after its window
  await waitFor(() => expect(drawing.querySelector('[data-thing]')).not.toBeNull());
  const before = drawing.querySelectorAll('[data-thing]').length;
  await userEvent.type(field, '{Control>}{End}{/Control}{Enter}  C --> Thanks');
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(before + 2));
  field.blur();
}

/** Writes a part with a diagram at the end of a file of Markdown, which is a page then. */
export async function writeDocument({ canvas, userEvent }: Steps): Promise<void> {
  await userEvent.click(await canvas.findByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Edit the whole document' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Edit the whole document' }));
  await window.findByRole('img', { name: 'Steps' });
  await userEvent.type(
    await window.findByRole('textbox', { name: 'As it is written' }),
    '{Control>}{End}{/Control}{Enter}## Later{Enter}{Enter}```mermaid{Enter}graph LR{Enter}  now --> then{Enter}```',
  );
  await window.findByRole('heading', { name: 'Later' });
  await window.findByRole('img', { name: 'Later' });
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
  await canvas.findByRole('heading', { name: 'Later' });
}

/** Writes another color into the look of the first shape. */
export async function writeLook(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await askFirst(steps, 'Edit the look as text…');
  const window = within(await canvas.findByRole('dialog', { name: 'Edit the look as text…' }));
  const field = await window.findByRole<HTMLTextAreaElement>('textbox', { name: 'Look' });
  await waitFor(() => expect(field.value).toContain('ellipse;'));
  await userEvent.type(field, '{Control>}{End}{/Control}{Enter}fillColor=#f8cecc;');
  await userEvent.click(window.getByRole('button', { name: 'Change the look' }));
  await waitFor(() =>
    expect(drawing.querySelector('.meguri-paper')?.innerHTML).toContain('#f8cecc'),
  );
}
