import { expect, fireEvent, waitFor, within } from '@soroe/soroe/test';

import { drawnThings } from './diagramKits';
import { opened, openFormat, type Steps } from './diagramPanels';
/** What the stories of a drawing that is read do. */
import { pressTool } from './pressTool';

/** Enter chooses the first shape, which a screen reader then says. */
export async function chooseFirst(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() =>
    expect(canvas.getByText('Ellipse “Open the app”, 1 of 12')).toBeInTheDocument(),
  );
}

/** Chooses the shape that has the link, and gives its first step another opacity. */
export async function changeSteps(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(7)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const list = within(await canvas.findByRole('list', { name: 'What the link does' }));
  const opacity = list.getAllByRole('spinbutton', { name: /^Opacity/u })[0];
  if (opacity === undefined) throw new Error('no opacity');
  await expect(opacity).toHaveDisplayValue('30');
  await userEvent.clear(opacity);
  await userEvent.type(opacity, '20');
  await expect(list.getAllByRole('listitem')).toHaveLength(11);
}

/** Opens the panel with the CSS, and chooses the card. */
export async function readCard(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(6)(steps);
  await pressTool(steps, 'Measures and CSS');
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Enter}');
  await expect(await canvas.findByText(/display: flex;/u)).toBeVisible();
}

/** Goes to what was changed since the earlier state that the app gives. */
export async function readChanges(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(4)(steps);
  const list = within(await canvas.findByRole('region', { name: 'What has changed' }));
  await expect(list.getByRole('status')).toHaveTextContent('3');
  const [first] = list.getAllByRole('button');
  if (first === undefined) throw new Error('nothing to go to');
  await userEvent.click(first);
  await waitFor(() => expect(first).toHaveAttribute('aria-current', 'true'));
}

/** Reads which columns of a table are not as they were. */
export async function checkTables({ canvas }: Steps): Promise<void> {
  const list = within(await canvas.findByRole('region', { name: 'What has changed' }));
  const books = await list.findByRole('button', { name: /^books/u });
  await expect(books).toHaveTextContent('isbn');
  await expect(list.getByText(/loans\.member_id → members\.id/u)).toBeVisible();
}

/** Puts one table of the list back. */
export async function putBack({ canvas, userEvent }: Steps): Promise<void> {
  const list = within(await canvas.findByRole('region', { name: 'What has changed' }));
  await userEvent.click(await list.findByRole('button', { name: 'Put back: books' }));
  await waitFor(() => expect(list.queryByRole('button', { name: /^books/u })).toBeNull());
  await userEvent.click(list.getByRole('button', { name: /^members/u }));
  await expect(await list.findByRole('button', { name: /^Put back: members/u })).toBeVisible();
}

/** Waits for the changes in the text, and puts the first one back. */
export async function checkText({ canvas, userEvent }: Steps): Promise<void> {
  const text = within(await canvas.findByRole('article', { name: 'What has changed' }));
  const all = await text.findAllByRole('button', { name: 'Put this back' });
  const [, second] = all;
  if (second !== undefined) await userEvent.click(second);
  await waitFor(() =>
    expect(text.getAllByRole('button', { name: 'Put this back' })).toHaveLength(all.length - 1),
  );
}

/** Opens the panel with the notes, goes to the form that is ready, and writes the colors another way. */
export async function readNotes(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(4)(steps);
  await pressTool(steps, 'Measures and CSS');
  await waitFor(() =>
    expect(
      canvasElement.querySelectorAll('[data-part="note"], [data-part="measure"]'),
    ).toHaveLength(2),
  );
  const ready = within(await canvas.findByRole('region', { name: 'Ready to build' }));
  await userEvent.click(ready.getByRole('button'));
  await expect(await canvas.findByRole('checkbox', { name: 'Ready to build' })).toBeChecked();
  await userEvent.selectOptions(canvas.getByRole('combobox', { name: 'Colors' }), 'oklch');
  const css = canvas.getByRole('group', { name: 'CSS' });
  await waitFor(() => expect(css).toHaveTextContent('background: oklch'));
}

/** Presses the sign of a note, and opens the list of the shapes that the page has. */
export async function readOneNote(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(4)(steps);
  const sign = await waitFor(() => {
    const found = canvasElement.querySelector('[data-part="note-sign"]');
    if (found === null) throw new Error('no sign');
    return found;
  });
  await userEvent.click(sign);
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-part="note"]')).toHaveTextContent('Wait here'),
  );
  // On a phone the list is closed
  const used = canvas.queryByRole('heading', { name: 'On this page' });
  if (used === null) return;
  await userEvent.click(used);
  await opened(used.closest('details'));
}

/** What only looks at a drawing has no buttons that change it. */
export async function findNoUndo({ canvas }: Steps): Promise<void> {
  await canvas.findByRole('button', { name: 'Zoom in' });
  await expect(canvas.queryByRole('button', { name: 'Undo' })).toBeNull();
}

/** Chooses the price of a card in the list of what is on the page, and hides the title of that card. */
export async function listContents(steps: Steps): Promise<void> {
  const { canvas, canvasElement, userEvent } = steps;
  await drawnThings(14)(steps);
  // On a phone the panel is closed at first
  if (canvas.queryByRole('tab', { name: 'Layers' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('tab', { name: 'Layers' }));
  const [last] = await canvas.findAllByRole('treeitem', { name: 'Product' });
  if (last === undefined) throw new Error('the cards are in the list');
  last.focus();
  await userEvent.keyboard('{ArrowRight}');
  await userEvent.click(await canvas.findByRole('button', { name: '3,600 yen' }));
  await userEvent.click(canvas.getByRole('button', { name: 'Hide “Tray”' }));
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-thing="tray-title"]')).not.toBeInTheDocument(),
  );
}

/** Leaves only the prices in the list. */
export async function findEntry(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(14)(steps);
  if (canvas.queryByRole('tab', { name: 'Layers' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await userEvent.click(await canvas.findByRole('tab', { name: 'Layers' }));
  await userEvent.type(await canvas.findByRole('searchbox', { name: 'Find by name' }), 'yen');
  await expect(await canvas.findByRole('button', { name: '3,600 yen' })).toBeVisible();
  await expect(canvas.queryByRole('button', { name: 'Tray' })).toBeNull();
}

/** Opens the panel with the measures by a part of its name. */
export async function findAction(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  canvas.getByRole('application', { name: 'Drawing' }).focus();
  await userEvent.keyboard('{Control>}k{/Control}');
  const field = await canvas.findByRole('combobox', { name: 'Find an action…' });
  await userEvent.type(field, 'css');
  await expect(await canvas.findByRole('option', { name: 'Measures and CSS' })).toBeVisible();
  await userEvent.type(field, '{Enter}');
  await expect(
    await canvas.findByRole('complementary', { name: 'Measures and CSS' }),
  ).toBeVisible();
}

/** Goes so far that nothing of the drawing is left, and back. */
export async function loseDrawing(steps: Steps): Promise<void> {
  const { canvas, userEvent } = steps;
  await drawnThings(12)(steps);
  const drawing = canvas.getByRole('application', { name: 'Drawing' });
  const name = { name: 'Back to the drawing' };
  await expect(canvas.queryByRole('button', name)).toBeNull();
  await fireEvent.wheel(drawing, { deltaX: 9000, deltaY: 9000 });
  await userEvent.click(await canvas.findByRole('button', name));
  await waitFor(() => expect(canvas.queryByRole('button', name)).toBeNull());
  await expect(drawing).toHaveFocus();
  await fireEvent.wheel(drawing, { deltaX: 9000, deltaY: 9000 });
  await expect(await canvas.findByRole('button', name)).toBeVisible();
}

/** Opens the window that makes a document of the drawing. */
async function documentWindow({ canvas, userEvent }: Steps) {
  await userEvent.click(await canvas.findByTitle('File'));
  await userEvent.click(
    await canvas.findByRole('menuitem', { name: 'Make a document of the drawing…' }),
  );
  return within(await canvas.findByRole('dialog', { name: 'Make a document of the drawing' }));
}
export async function makeDocument(steps: Steps): Promise<void> {
  const made = await documentWindow(steps);
  await expect(await made.findByRole('heading', { level: 1 })).toHaveTextContent('design');
  await expect(await made.findByRole('img')).toBeVisible();
}
/** Saves it, and opens the window once more. */
export async function renewInFolder(steps: Steps): Promise<void> {
  const { userEvent } = steps;
  const made = await documentWindow(steps);
  const save = await made.findByRole('button', { name: 'Save to the folder' });
  // Not before the folder is read: until then nobody knows whether a document is there
  await waitFor(() => expect(save).toBeEnabled());
  await userEvent.click(save);
  await expect(await made.findByText('Saved: “docs/shop-design.md”')).toBeVisible();
  await userEvent.click(await made.findByRole('button', { name: 'Close' }));
  const again = await documentWindow(steps);
  await expect(await again.findByText(/“docs\/shop-design\.md” as it will be/u)).toBeVisible();
}
