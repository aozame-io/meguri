/** What a person does in the File menu, and the files that they get. */
import { flush, waitFor } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { click, titleOf } from './editorStage';

/** The text of each file, by its name. */
export const saved = new Map<string, string>();
const keep = async (name: string, file: Blob | undefined): Promise<void> => {
  saved.set(name, (await file?.text()) ?? '');
};
/** Catches the files that are handed to the reader. */
export const catchFiles = (): void => {
  saved.clear();
  const urls = new Map<string, Blob>();
  URL.createObjectURL = (blob: Blob) => {
    const url = `blob:${String(urls.size)}`;
    urls.set(url, blob);
    return url;
  };
  HTMLAnchorElement.prototype.click = function save(this: HTMLAnchorElement) {
    void keep(this.download, urls.get(this.getAttribute('href') ?? ''));
  };
};
const isPng = ({ textContent }: HTMLElement): boolean => textContent === 'PNG';
export const menu = async (name: string, item: string): Promise<void> => {
  await click(name);
  const found = all('button, [role="menuitem"]').find((el) => titleOf(el) === item);
  if (found === undefined) throw new Error(`no item ${item}`);
  found.click();
  // The window to print has the picture too, and may be there first
  const isThere = (): boolean => all('dialog:has(img) option').some(isPng);
  await (item.startsWith('Export') ? waitFor(isThere) : flush());
};
/** Gives a list of the window the choice with that title. */
export const pick = async (title: string): Promise<void> => {
  const row = all('dialog:has(img) select')
    .filter((found) => found instanceof HTMLSelectElement)
    .find(({ options }) => [...options].some((option) => option.textContent === title));
  if (row === undefined) throw new Error(`no ${title}`);
  row.value = [...row.options].find((option) => option.textContent === title)?.value ?? '';
  row.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
export const check = async (title: string): Promise<void> => {
  const label = all('dialog:has(img) label').find((found) => found.textContent.includes(title));
  label?.querySelector('input')?.click();
  await flush();
};
/** Opens the window for it, and takes the file as it is offered there. */
export const exportAs = async (kind: string, more?: () => Promise<void>): Promise<void> => {
  await menu('File', 'Export (PNG, SVG, HTML)…');
  await pick(kind);
  await more?.();
  await click('Download');
};
