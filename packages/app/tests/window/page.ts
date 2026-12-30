/** Uses the app as a person would who has opened a file with it: moves all that is in it, and saves. run.ts puts this into the page. */
async function until<Found>(look: () => Found | null | false): Promise<Found> {
  const found = look();
  if (found !== null && found !== false) return found;
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  return until(look);
}
const press = (on: Element, key: string, ctrlKey = false): boolean =>
  on.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }));

await until(() => document.title.startsWith('plan.drawio'));
const drawing = await until(() => document.querySelector<HTMLElement>('.meguri-canvas'));
// Nothing of the start is left below the app
await until(() => document.querySelector('#start') === null);
drawing.focus();
press(drawing, 'a', true);
press(drawing, 'ArrowRight');
await until(() => document.title.startsWith('•'));
press(document.body, 's', true);
