/** What the stories of the diagram editor do alike, and the longer of their steps. */
import type { StoryObj } from '@soroe/soroe';
import { expect, waitFor, within } from '@soroe/soroe/test';

import { listShapes } from './listShapes';

export type Steps = Parameters<NonNullable<StoryObj['play']>>[0];

/** Shows the format panel. On a phone it is closed at first. */
export async function openFormat(canvas: Steps['canvas'], user: Steps['userEvent']): Promise<void> {
  const isShown = (): boolean => canvas.queryByRole('complementary', { name: 'Format' }) !== null;
  const button = await canvas.findByRole('button', { name: 'Format' });
  // Open or closed: an open one is drawn a moment after its button
  await waitFor(() => expect(isShown()).toBe(button.getAttribute('aria-pressed') === 'true'));
  if (!isShown()) await user.click(button);
}

const end = (of: Element | null | undefined): number => of?.getBoundingClientRect().bottom ?? 0;

/** Until it is open all the way, what follows lies over what is in it, and the check of touch targets sees that. */
export async function opened(part: Element | null): Promise<void> {
  await waitFor(() => expect(end(part?.lastElementChild)).toBeLessThanOrEqual(end(part) + 1));
}

/** Opens the format panel with all that it has, also what says nothing yet. */
export async function showAll(canvas: Steps['canvas'], user: Steps['userEvent']): Promise<void> {
  await openFormat(canvas, user);
  const more = await canvas.findByRole('button', { name: /^(?:More|Fewer) settings$/u });
  if (more.getAttribute('aria-expanded') === 'false') await user.click(more);
}

/** Opens the format panel, and in it a part that is closed until it is asked for. */
export async function unfold(
  canvas: Steps['canvas'],
  user: Steps['userEvent'],
  title: string,
): Promise<void> {
  await openFormat(canvas, user);
  // It may be among those that show only when all are asked for
  if (canvas.queryByRole('heading', { name: title }) === null) await showAll(canvas, user);
  const heading = await canvas.findByRole('heading', { name: title });
  const part = heading.closest('details');
  if (part?.open === false) await user.click(heading);
  // It opens in a slow motion, and nothing in it has the focus before
  const field = part?.querySelector('input, select, button');
  await waitFor(() => expect(field?.checkVisibility()).toBe(true));
  await opened(part);
}

/** Opens the format panel: beside the drawing, or below it where that is narrow too. */
export async function showFormat({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await openFormat(canvas, userEvent);
  const panel = await canvas.findByRole('complementary', { name: 'Format' });
  const whole = drawing.closest('section')?.getBoundingClientRect().width ?? 0;
  await waitFor(() => {
    const [own, other] = [panel, drawing].map((one) => one.getBoundingClientRect().top);
    return whole < 560 ? expect(own).not.toBe(other) : expect(own).toBe(other);
  });
}

/** Turns the formulas of the page off, and on again. */
export async function turnFormulas({ canvas, canvasElement, userEvent }: Steps): Promise<void> {
  await canvas.findByRole('application', { name: 'Drawing' });
  const formulasOn = () => canvasElement.querySelectorAll('[data-thing] [role="img"]').length;
  await waitFor(() => expect(formulasOn()).toBe(3));
  await showAll(canvas, userEvent);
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
  // The place that it is about is in sight, also on a phone, where the panel is below the drawing
  await waitFor(() => {
    const sign = canvas.getByRole('button', { name: /^Comment 1,/u }).getBoundingClientRect();
    const [x, y] = [sign.x + sign.width / 2, sign.y + sign.height / 2];
    void expect(document.elementFromPoint(x, y)).toHaveTextContent('1');
  });
  await userEvent.click(panel.getByRole('button', { name: 'Settle' }));
  await expect(await canvas.findByRole('button', { name: 'Comments (1 open)' })).toBeVisible();
  await userEvent.click(panel.getByRole('checkbox', { name: 'Show settled ones' }));
  await expect(await panel.findByText('Settled')).toBeVisible();
}

/** Keeps the paper white in the dark theme, and lets it go with the theme again. */
export async function turnPaper({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await waitFor(() => expect(drawing).toHaveAttribute('data-paper', 'theme'));
  await showAll(canvas, userEvent);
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
  // The panel follows what is chosen a moment later, with another field
  const field = (): HTMLElement => canvas.getByRole('combobox', { name: 'Direction' });
  await waitFor(() => expect(field()).toHaveValue('row'));
  const way = field();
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
  await listShapes({ canvas, userEvent });
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Sign-in' })).toBeEnabled());
  drawing.focus();
  await userEvent.keyboard('{Enter}');
  const keep = canvas.getByRole('button', { name: 'Keep what is chosen as a shape' });
  await waitFor(() => expect(keep).toBeEnabled());
  await userEvent.click(keep);
  await waitFor(() => expect(canvas.getByRole('button', { name: 'Customer' })).toBeEnabled());
}

/** Puts a template on the page. */
export async function insertTemplate({ canvas, userEvent }: Steps): Promise<void> {
  const drawing = await canvas.findByRole('application', { name: 'Drawing' });
  await userEvent.click(canvas.getByLabelText('File', { selector: 'summary' }));
  await userEvent.click(await canvas.findByRole('menuitem', { name: 'Insert a template' }));
  await userEvent.click(await canvas.findByRole('button', { name: 'Mind map' }));
  await waitFor(() => expect(drawing.querySelectorAll('[data-thing]')).toHaveLength(25));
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
