import { expect, waitFor, within } from '@soroe/soroe/test';

import { openFormat, type Steps } from './diagramPanels';
/** What the stories of following lines and of looking for shapes do. */
import { pressTool } from './pressTool';

/** Goes along the lines from the first service to the next, and shows more of them. */
async function exploreServices({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(11));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.click(await canvas.findByRole('button', { name: 'Follow the lines' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Follow the lines' }));
  const near = await window.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(near.querySelectorAll('[data-thing]')).toHaveLength(7));
  near.focus();
  await userEvent.keyboard('{Tab}{Enter}');
  await waitFor(() => expect(window.getByText('1 in, 1 out')).toBeVisible());
  await userEvent.click(window.getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(near.querySelectorAll('[data-thing]')).toHaveLength(9));
}

/** Looks for a server in the list of shapes. */
async function findServer({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // The lists of a narrow editor close once it knows its width, before it draws
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(19));
  // On a phone the list is closed at first
  if (canvas.queryByRole('searchbox', { name: 'Find a shape' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find a shape' }), 'server');
  await expect(await canvas.findByRole('button', { name: 'Mail server' })).toBeVisible();
}

/** Makes a diagram of a text, and changes it by that text. */
async function changeByText({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const count = (): number => drawing.querySelectorAll('[data-thing]').length;
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Insert from text' }));
  const first = await canvas.findByRole('dialog', { name: 'Insert from text' });
  await userEvent.type(
    within(first).getByRole('textbox', { name: 'Text' }),
    'flowchart LR\norder --> pay',
  );
  await userEvent.click(within(first).getByRole('button', { name: 'Insert' }));
  await waitFor(() => expect(count()).toBe(4));
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the text…' }));
  const second = await canvas.findByRole('dialog', { name: 'Edit the text' });
  await userEvent.type(within(second).getByRole('textbox', { name: 'Text' }), ' --> ship');
  await userEvent.click(within(second).getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(count()).toBe(6));
}

/** Finds a text and replaces a part of it, with the overview in the corner. */
async function findText(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(12));
  await pressTool(steps, 'Overview');
  await pressTool(steps, 'Find a text');
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find a text' }), 'pass');
  await waitFor(() => expect(canvas.getByText('1 of 1')).toBeVisible());
  await userEvent.click(canvas.getByRole('button', { name: 'Find and replace' }));
  await userEvent.type(await canvas.findByRole('textbox', { name: 'Replace with' }), 'code');
  await userEvent.click(canvas.getByRole('button', { name: 'Replace all' }));
  await waitFor(() => expect(canvas.getByText('1 changed')).toBeVisible());
}

/** Looks for the shapes of a sequence diagram in the list. */
async function findLifeline({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(7));
  if (canvas.queryByRole('complementary', { name: 'Shapes' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find a shape' }), 'uml');
  await userEvent.clear(canvas.getByRole('searchbox', { name: 'Find a shape' }));
  await userEvent.type(canvas.getByRole('searchbox', { name: 'Find a shape' }), 'sequence');
  await waitFor(() => expect(canvas.queryByRole('button', { name: 'Rectangle' })).toBeNull());
  await expect(canvas.getByRole('button', { name: 'Lifeline' })).toBeVisible();
}

/** Gives the look of one shape to another, with the menu of the right button. */
async function askForMenu({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(13));
  // The focus brings all of the drawing in sight, and a scroll would close the menu: it is over with the next frame
  drawing.focus();
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  const [first, second] = drawing.querySelectorAll('[data-thing]');
  const ask = async (thing: Element | undefined): Promise<void> => {
    if (thing === undefined) throw new Error('nothing is drawn');
    const { left, top, width, height } = thing.getBoundingClientRect();
    const coords = { clientX: left + width / 2, clientY: top + height / 2 };
    await userEvent.pointer({ keys: '[MouseRight]', target: thing, coords });
  };
  // “Order and groups” in the bar has some of the same
  const item = async (name: string): Promise<HTMLElement> => {
    const menu = await canvas.findByRole('menu', { name: 'What to do here' });
    return within(menu).findByRole('menuitem', { name });
  };
  await ask(first);
  await userEvent.click(await item('Copy the look'));
  await ask(second);
  await userEvent.click(await item('Paste the look'));
  await waitFor(() => expect(canvas.queryByRole('menu', { name: 'What to do here' })).toBeNull());
}

/** Makes all shapes as large as their texts, and takes no step for that but one. */
async function fitTexts({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(12));
  const width = (): number =>
    drawing.querySelector('.meguri-paper [data-thing]')?.getBoundingClientRect().width ?? 0;
  const before = width();
  drawing.focus();
  await userEvent.keyboard('{Control>}a{Shift>}y{/Shift}{/Control}');
  await waitFor(() => expect(width()).not.toBe(before));
  await userEvent.keyboard('{Escape}');
}

/** Writes a number at each end of a line. */
async function writeAtEnds({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(3));
  const write = async (spot: string, text: string): Promise<void> => {
    drawing.focus();
    await userEvent.keyboard('{Escape}{Enter}{Tab}{Tab}');
    await openFormat(canvas, userEvent);
    await userEvent.click(await canvas.findByRole('button', { name: spot }));
    // The simulated keyboard does not write into a field that is no `input`
    const field = await canvas.findByRole('textbox', { name: 'Text' });
    field.textContent = text;
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await userEvent.keyboard('{Escape}');
  };
  await write('At the start', '1');
  await write('At the end', '0..*');
  await waitFor(() => expect(drawing).toHaveTextContent('0..*'));
  // Focus scrolled the panel while it was still being laid out, which leaves it a pixel higher or lower
  const place = await canvas.findByRole('region', { name: 'Text on a line' });
  place.scrollIntoView({ block: 'start' });
}

/** Puts a shape of the list on an empty page. */
async function addRectangle({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await canvas.findByRole('navigation', { name: 'Pages' });
  // On a phone the list is closed at first
  if (canvas.queryByRole('button', { name: 'Rectangle' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Rectangle' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(1));
  // The drawing is drawn at once, the bar around it when the framework comes to it
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Undo' })).toBeEnabled());
}

/** Chooses a table, which the format panel then counts the rows of, and keeps the texts of its cells off the lines. */
async function chooseTable({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(21));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await expect(await canvas.findByRole('spinbutton', { name: 'Rows' })).toHaveValue(4);
  const room = await canvas.findByRole('spinbutton', { name: /^Room at the sides/u });
  await userEvent.clear(room);
  await userEvent.type(room, '12{Enter}');
  await expect(room).toHaveValue(12);
}

/** Makes a hexagon of “Pack it”, which comes after the container and what is in front of it there. */
async function changeForm({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(13));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const part = within(await canvas.findByRole('region', { name: 'Shape' }));
  await userEvent.click(part.getByRole('button', { name: 'Change the shape' }));
  await userEvent.click(await part.findByRole('button', { name: 'Hexagon' }));
  await waitFor(() => expect(canvas.getByText(/^Hexagon “Pack it”/u)).toBeInTheDocument());
}

/** Shows the pages to others, and goes on to the second and back. There it chooses the first shape. */
async function presentPages({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(12));
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Present the pages' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Present the pages' }));
  await waitFor(() => expect(window.getByText('1 of 2: Sign in')).toBeVisible());
  await userEvent.keyboard('{ArrowRight}');
  await waitFor(() => expect(window.getByText('2 of 2: Tables')).toBeVisible());
  await waitFor(() => expect(window.getByRole('button', { name: 'Next page' })).toBeDisabled());
  await userEvent.keyboard('{ArrowLeft}{Enter}');
  await waitFor(() => expect(window.getByText('1 of 2: Sign in')).toBeVisible());
  await waitFor(() => expect(window.getByText(/^Ellipse “Open the app”/u)).toBeInTheDocument());
}

/** Lets all lines hop over those they cross, strikes the texts through and takes that back, and gives them another font. */
async function hopLines({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(12));
  const bows = (): number =>
    drawing.querySelectorAll('[data-thing] path[fill="none"][d*="C"]').length;
  await expect(bows()).toBe(1);
  drawing.focus();
  await userEvent.keyboard('{Control>}a{/Control}');
  await openFormat(canvas, userEvent);
  const lines = within(await canvas.findByRole('region', { name: 'Line' }));
  await userEvent.selectOptions(lines.getByRole('combobox', { name: 'Crossings' }), 'Bow');
  // Of the line to the ground and the three over it, one hopped before
  await waitFor(() => expect(bows()).toBe(3));
  const letters = within(canvas.getByRole('region', { name: 'Text' }));
  await userEvent.selectOptions(letters.getByRole('combobox', { name: 'Font' }), 'Georgia');
  await userEvent.click(letters.getByRole('button', { name: 'Strikethrough' }));
  await waitFor(() =>
    expect(letters.getByRole('button', { name: 'Strikethrough' })).toHaveAttribute(
      'aria-pressed',
      'true',
    ),
  );
  await userEvent.click(letters.getByRole('button', { name: 'Strikethrough' }));
  // Without the frames around what is chosen, the hops are seen
  drawing.focus();
  await userEvent.keyboard('{Escape}');
}

/** Makes the last word of “Open the app” bold and red. */
async function changeLetters({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(12));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Enter}');
  const field = await canvas.findByRole('textbox', { name: 'Text' });
  const letters = field.querySelector('span')?.firstChild;
  await expect(field).toHaveTextContent('Open the app');
  if (letters) field.ownerDocument.getSelection()?.setBaseAndExtent(letters, 9, letters, 12);
  const bar = within(await canvas.findByRole('toolbar', { name: 'Chosen letters' }));
  await userEvent.click(bar.getByRole('button', { name: 'Bold' }));
  await userEvent.click(bar.getByRole('button', { name: 'Red' }));
  await waitFor(() => expect(within(field).getByText('app')).toHaveStyle({ fontWeight: '700' }));
  await userEvent.keyboard('{Escape}');
  await waitFor(() =>
    expect(within(drawing).getByText('app')).toHaveAttribute('font-weight', 'bold'),
  );
}

/** Gives “Open the app” and what comes after it a tag, and hides all that have it. */
async function hideByTag({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const count = (): number => drawing.querySelectorAll('.meguri-paper [data-thing]').length;
  await waitFor(() => expect(count()).toBe(12));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const chosen = within(await canvas.findByRole('region', { name: 'Tags' }));
  await userEvent.type(chosen.getByRole('textbox', { name: 'New tag' }), 'later{Enter}');
  await expect(await chosen.findByRole('checkbox', { name: 'later' })).toBeChecked();
  drawing.focus();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(await canvas.findByRole('button', { name: 'Hide all with “later”' }));
  // The line from it goes along
  await waitFor(() => expect(count()).toBe(10));
}

/** Presses the server, which shows what it is made of. */
async function unfoldServer({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  const count = (): number => drawing.querySelectorAll('.meguri-paper [data-thing]').length;
  await waitFor(() => expect(count()).toBe(3));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Enter}');
  await waitFor(() => expect(count()).toBe(9));
}

/** By name, for `plays.ts`. */
export const ways = {
  addRectangle,
  askForMenu,
  changeByText,
  changeForm,
  changeLetters,
  chooseTable,
  exploreServices,
  findLifeline,
  findServer,
  findText,
  fitTexts,
  hideByTag,
  hopLines,
  presentPages,
  unfoldServer,
  writeAtEnds,
};
