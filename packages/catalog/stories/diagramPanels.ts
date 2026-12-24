/** What the stories of the diagram editor do alike, and the longer of their steps. */
import type { StoryObj } from '@soroe/soroe';
import { expect, waitFor, within } from '@soroe/soroe/test';

export type Steps = Parameters<NonNullable<StoryObj['play']>>[0];

/** Shows the format panel. On a phone it is closed at first. */
export async function openFormat(canvas: Steps['canvas'], user: Steps['userEvent']): Promise<void> {
  const isShown = (): boolean => canvas.queryByRole('complementary', { name: 'Format' }) !== null;
  const button = await canvas.findByRole('button', { name: 'Format' });
  // Open or closed: an open one is drawn a moment after its button
  await waitFor(() => expect(isShown()).toBe(button.getAttribute('aria-pressed') === 'true'));
  if (!isShown()) await user.click(button);
}

/** Turns the formulas of the page off, and on again. */
export async function turnFormulas({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const formulasOn = () => canvasElement.querySelectorAll('[data-thing] [role="img"]').length;
  await waitFor(() => expect(formulasOn()).toBe(3));
  await openFormat(canvas, userEvent);
  const choice = await canvas.findByRole('checkbox', { name: 'Formulas' });
  await userEvent.click(choice);
  await waitFor(() => expect(formulasOn()).toBe(0));
  await userEvent.click(choice);
  await waitFor(() => expect(formulasOn()).toBe(3));
}

/** Adds a rule, gives it something to look for, and deletes it. */
export async function changeRules({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Edit the rules…' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Style rules' }));
  await expect(window.getByRole('group', { name: 'Rule 1' })).toHaveTextContent('Matches 1');
  await userEvent.click(window.getByRole('button', { name: 'Add a rule' }));
  const rule = await window.findByRole('group', { name: 'Rule 3' });
  await userEvent.type(within(rule).getByRole('textbox', { name: 'Value' }), 'up');
  await waitFor(() => expect(rule).toHaveTextContent('Matches 5'));
  await userEvent.click(window.getByRole('button', { name: 'Delete rule 3' }));
  await waitFor(() => expect(window.queryByRole('group', { name: 'Rule 3' })).toBeNull());
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
}

/** Puts another screen into the first shape, and goes from it to the next. */
export async function tryScreens({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-screen]')).toHaveLength(4));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const field = await canvas.findByRole('combobox', { name: 'Screen' });
  await expect(field).toHaveValue('Shop');
  await userEvent.clear(field);
  await userEvent.type(field, 'filtered');
  await userEvent.click(await canvas.findByRole('option', { name: /filtered/u }));
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-screen="shop"]')).toHaveTextContent('Shop: dark'),
  );
  await userEvent.click(canvas.getByRole('button', { name: 'Try the screens' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Try the screens' }));
  const before = await window.findByRole('button', { name: 'Open the cart' });
  await userEvent.selectOptions(
    window.getByRole('combobox', { name: 'Scenario' }),
    'Mistype the email',
  );
  // The scenario brings buttons of its own
  await waitFor(() => expect(before).not.toBeInTheDocument());
  await userEvent.click(await window.findByRole('button', { name: 'Open the cart' }));
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent('Checkout'));
  // The screen has a button “Order” too
  const next = within(window.getByRole('group', { name: 'Go on to' }));
  await userEvent.click(next.getByRole('button', { name: 'Order' }));
  await expect(await next.findByRole('button', { name: 'No' })).toBeVisible();
  await expect(next.queryByRole('button', { name: 'Yes' })).toBeNull();
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
}

/** Makes a task of BPMN one that a script does. */
export async function changeTask({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const look = await waitFor(() => {
    const found = canvasElement.querySelector('[data-thing="look"]');
    if (found === null) throw new Error('nothing drawn yet');
    return found;
  });
  await userEvent.click(look);
  await openFormat(canvas, userEvent);
  const task = await canvas.findByRole('combobox', { name: 'Task' });
  await expect(task).toHaveValue('user');
  await userEvent.selectOptions(task, 'script');
  await waitFor(() => expect(task).toHaveValue('script'));
}

/** Opens the first comment in the list, reads the answer, and settles it. */
export async function settleComment({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-screen]')).toHaveLength(4));
  await userEvent.click(await canvas.findByRole('button', { name: 'Comments (2 open)' }));
  const panel = within(await canvas.findByRole('complementary', { name: 'Comments' }));
  await userEvent.click(await panel.findByRole('button', { name: /The button says/u }));
  await expect(await panel.findByText('“Open the cart”.')).toBeVisible();
  await userEvent.click(panel.getByRole('button', { name: 'Settle' }));
  await expect(await canvas.findByRole('button', { name: 'Comments (1 open)' })).toBeVisible();
  await userEvent.click(panel.getByRole('checkbox', { name: 'Show settled ones' }));
  await expect(await panel.findByText('Settled')).toBeVisible();
}

/** Keeps the paper white in the dark theme, and lets it go with the theme again. */
export async function turnPaper({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing).toHaveAttribute('data-paper', 'theme'));
  await openFormat(canvas, userEvent);
  const white = await canvas.findByRole('checkbox', { name: 'White paper in the dark theme' });
  await userEvent.click(white);
  await waitFor(() => expect(drawing).toHaveAttribute('data-paper', 'white'));
  await userEvent.click(white);
  await waitFor(() => expect(drawing).toHaveAttribute('data-paper', 'theme'));
}

/** Puts the buttons of the card below each other, and lets one of them be as wide as the other. */
export async function fillCard({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(6));
  drawing.focus();
  await userEvent.keyboard('{Enter}{Tab}{Tab}{Tab}');
  await openFormat(canvas, userEvent);
  const way = await canvas.findByRole('combobox', { name: 'Direction' });
  // The panel follows what is chosen a moment later
  await waitFor(() => expect(way).toHaveValue('row'));
  await userEvent.selectOptions(way, 'column');
  await waitFor(() => expect(way).toHaveValue('column'));
  drawing.focus();
  await userEvent.keyboard('{Tab}{Tab}');
  await waitFor(() => expect(canvas.getByText(/“Change the day”/u)).toBeInTheDocument());
  const width = await canvas.findByRole('combobox', { name: 'Width by' });
  await userEvent.selectOptions(width, 'fill');
  await waitFor(() => expect(width).toHaveValue('fill'));
}

/** Keeps the chosen shape under “My shapes”. */
export async function keepShape({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(11));
  if (canvas.queryByRole('region', { name: 'My shapes' }) === null)
    await userEvent.click(canvas.getByRole('button', { name: 'Shapes' }));
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Sign-in' })).toBeEnabled());
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  const keep = canvas.getByRole('button', { name: 'Keep what is chosen as a shape' });
  await waitFor(() => expect(keep).toBeEnabled());
  await userEvent.click(keep);
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Customer' })).toBeEnabled());
}

/** Rounds the button that is a component, and with it those in all cards. Then one card gets the other variant. */
export async function changeComponent({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(14));
  const buttons = (): (string | null | undefined)[] =>
    ['buy', 'card-buy', 'cup-buy', 'tray-buy'].map((id) =>
      canvasElement.querySelector(`[data-thing="${id}"] path`)?.getAttribute('d'),
    );
  const [before] = buttons();
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await waitFor(() => expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveValue('Button'));
  await userEvent.click(await canvas.findByRole('checkbox', { name: 'Rounded corners' }));
  await waitFor(() => expect(buttons()[0]).not.toBe(before));
  await expect(new Set(buttons()).size).toBe(1);
  const last = canvasElement.querySelector('[data-thing="tray-buy"]');
  if (last === null) throw new Error('the last card has a button');
  await userEvent.click(last);
  const variant = await canvas.findByRole('combobox', { name: 'Variant of “Button”' });
  await userEvent.selectOptions(variant, 'Sold out');
  await waitFor(() =>
    expect(canvasElement.querySelector('[data-thing="tray-buy"]')).toHaveTextContent('Sold out'),
  );
}

/** Puts a template on the page. */
export async function insertTemplate({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await canvas.findByRole('navigation', { name: 'Pages' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Insert a template' }));
  const own = await canvas.findByRole('button', { name: 'Sign-in' });
  await waitFor(() => expect(own).toBeEnabled());
  await userEvent.click(canvas.getByRole('button', { name: 'Mind map' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(25));
}

/** Makes a text style italic, and with it all that goes by it. */
export async function changeStyle({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const slanted = (): number => canvasElement.querySelectorAll('text[font-style="italic"]').length;
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(5));
  await expect(slanted()).toBe(0);
  await openFormat(canvas, userEvent);
  const style = within(await canvas.findByRole('group', { name: 'Heading' }));
  await userEvent.click(style.getByRole('button', { name: 'Italic' }));
  await waitFor(() => expect(slanted()).toBe(4));
}

/** Gives the data `owner` of the first shape another value, which its text shows. */
export async function changeOwner({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(3));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const owner = await canvas.findByRole('textbox', { name: 'owner' });
  await userEvent.clear(owner);
  await userEvent.type(owner, 'Aoi');
  await waitFor(() =>
    expect(drawing.querySelector('[data-thing="shop"]')).toHaveTextContent('Aoi'),
  );
}

/** Turns one of the switches on, and goes on to the next screen. */
export async function trySwitches({ canvas, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(await canvas.findByRole('button', { name: 'Try the screens' }));
  const window = within(await canvas.findByRole('dialog', { name: 'Try the screens' }));
  const screen = within(await window.findByRole('group', { name: 'Settings' }));
  const [first] = await screen.findAllByRole('button', { name: 'Switch Off' });
  if (first === undefined) throw new Error('there are two switches');
  await userEvent.click(first);
  await waitFor(() => expect(first).toHaveAccessibleName('Switch On'));
  await expect(screen.getAllByRole('button', { name: 'Switch Off' })).toHaveLength(1);
  await userEvent.click(screen.getByRole('button', { name: 'Saved' }));
  await waitFor(() => expect(window.getByRole('status')).toHaveTextContent('Saved'));
  await userEvent.click(window.getByRole('button', { name: 'Close' }));
}

/** Lets go of the right side with “Close”, and holds it there again. */
export async function holdClose({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const close = await waitFor(() => {
    const found = canvasElement.querySelector('[data-thing="close"]');
    if (found === null) throw new Error('nothing drawn yet');
    return found;
  });
  await userEvent.click(close);
  await openFormat(canvas, userEvent);
  const side = await canvas.findByRole('combobox', { name: 'Hold sideways' });
  await expect(side).toHaveValue('end');
  await userEvent.selectOptions(side, 'Left');
  await waitFor(() => expect(side).toHaveValue('start'));
  await userEvent.selectOptions(side, 'Right');
  await waitFor(() => expect(side).toHaveValue('end'));
}

/** Stops what flows along the lines, and lets it go again. */
export async function stopFlow({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  // A ring is drawn as two
  await waitFor(() => expect(drawing.querySelectorAll('path[data-flow]')).toHaveLength(4));
  await userEvent.click(canvas.getByRole('button', { name: 'Stop the flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'still'));
  await userEvent.click(await canvas.findByRole('button', { name: 'Let it flow' }));
  await waitFor(() => expect(drawing).toHaveAttribute('data-flow', 'on'));
}

/** Puts all cards into one line, and lets them wrap again. */
export async function turnWrap({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(canvasElement.querySelectorAll('[data-thing]')).toHaveLength(6));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  const wrap = await canvas.findByRole('checkbox', { name: 'Wrap into several lines' });
  await expect(wrap).toBeChecked();
  await userEvent.click(wrap);
  await waitFor(() => expect(wrap).not.toBeChecked());
  await userEvent.click(wrap);
  await waitFor(() => expect(wrap).toBeChecked());
}

/** Folds a container, and opens it again. */
export async function foldOrder({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(11));
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  await openFormat(canvas, userEvent);
  await userEvent.click(await canvas.findByRole('button', { name: 'Fold' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(7));
  await userEvent.click(await canvas.findByRole('button', { name: 'Unfold' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(11));
}
