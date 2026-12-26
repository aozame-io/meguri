/** What the tests of catalogs in the editor share: the list, the panel of a part, and its frames. */
import { beforeAll } from 'bun:test';

import { flush } from '../../../tests/dom';
import { all } from '../../../tests/stage';
import { fromCatalog, type FromCatalog } from '../../core/src/catalog/placed';
import { thingsOf, type Opened } from './editorStage';

export function quietFrames(): void {
  beforeAll(() => {
    // happy-dom loads no page into a frame, and says so for each
    const addresses = new WeakMap<object, string>();
    Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
      configurable: true,
      get(this: object) {
        return addresses.get(this) ?? '';
      },
      set(this: HTMLIFrameElement, address: string) {
        addresses.set(this, address);
        this.srcdoc = '';
      },
    });
  });
}

export const LIST = 'section[aria-label="Catalogs"]';
export const PANEL = 'section[aria-label="Component of a catalog"]';
export const type = async (field: Element, text: string): Promise<void> => {
  if (!(field instanceof HTMLInputElement)) throw new TypeError('no field');
  field.value = text;
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
  await flush();
};
export const rowOf = (name: string): Element => {
  const row = all(`${PANEL} label`).find((label) => label.textContent.startsWith(name));
  const field = row?.querySelector('input, select');
  if (field === null || field === undefined) throw new Error(`no field ${name}`);
  return field;
};
export const partsNow = ({ now }: Opened): (FromCatalog | undefined)[] =>
  thingsOf(now()).flatMap((thing) => (thing.kind === 'shape' ? [fromCatalog(thing)] : []));
export const frames = (): string[] =>
  all('.meguri-screen iframe').map((frame) =>
    frame instanceof HTMLIFrameElement ? frame.src : '',
  );
