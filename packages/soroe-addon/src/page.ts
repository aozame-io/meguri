/** The docs page of a flow. The editor comes with the first page that has one, not with every story. */
import { partsLoaded } from './partsLoaded';

type Shown = {
  readonly element: HTMLElement;
  /** What the file may hold while this is on the page: what it began with, and what was saved from here. */
  readonly contents: Set<string>;
  /** Somebody else has written the file. */
  changed: (content: string) => void;
};
const shown = new Map<string, Shown>();

/** `key` stands for the file when it is saved. Coming back to the page finds it as it was left. */
export function flowPage(file: unknown, key: string, tryOut = false): HTMLElement {
  const before = shown.get(key);
  if (before !== undefined) return before.element;
  const element = document.createElement('div');
  element.className = 'sb-unstyled';
  const contents = new Set([JSON.stringify(file)]);
  const made: Shown = {
    element,
    contents,
    changed(content) {
      // Before the editor is there
      contents.clear();
      contents.add(content);
    },
  };
  shown.set(key, made);
  const show = async (): Promise<void> => {
    const { showFlow } = await partsLoaded();
    const [content = ''] = contents;
    made.changed = await showFlow(element, {
      content,
      key,
      tryOut,
      onSave(next) {
        contents.add(next);
      },
      onHeld(held) {
        contents.clear();
        contents.add(held);
      },
    });
  };
  void show();
  return element;
}

/** The file has changed while the catalog is open. */
export function flowChanged(file: unknown, key: string): void {
  const page = shown.get(key);
  const content = JSON.stringify(file);
  if (page?.contents.has(content) === false) page.changed(content);
}
