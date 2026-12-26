/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { WAITING } from '@meguri-dev/core/internal';

import { useEffect, useId, useRef, useState } from '#jsx';
import { CommandPalette, type Command } from '#najimu-ui';

import type { DiagramWords } from './words';

const PRESSED = 'button, input[type="checkbox"]';
/** What is on the page rather than something to do, the windows with buttons of their own, and what cannot be pressed. */
const LEFT_OUT = '[role="application"], dialog, [role="dialog"], :disabled';
/** Fields keep Ctrl+K: it is a key for writing on a Mac. The one that only waits beside a chosen shape does not. */
const WRITES = `input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable]:not(.${WAITING})`;

const nameOf = (el: Element): string => {
  const label = el instanceof HTMLInputElement ? el.closest('label') : el;
  const name = el.getAttribute('aria-label') ?? label?.textContent ?? '';
  return (name === '' ? el.getAttribute('title') : name)?.trim() ?? '';
};

/** All that can be pressed in the editor now, also in the menus that are closed. The buttons say it themselves, so that no list has to be kept beside them. */
function actionsIn(editor: Element, words: DiagramWords): Command[] {
  const own = words.findAction;
  const finds = new Map([
    [words.play, words.playFinds],
    [words.fromTemplate, words.templateFinds],
  ]);
  const named = Array.from(editor.querySelectorAll<HTMLElement>(PRESSED), (el) => {
    const part = el.closest('section[aria-label]');
    const name = nameOf(el);
    const label =
      part === null || part === editor || name === ''
        ? name
        : `${part.getAttribute('aria-label') ?? ''}: ${name}`;
    return { el, label };
  });
  const found = new Map<string, HTMLElement>();
  named.forEach(({ el, label }) => {
    // Some are in the bar and in a menu too
    if (label === '' || label === own || found.has(label) || el.closest(LEFT_OUT) !== null) return;
    found.set(label, el);
  });
  return Array.from(found, ([label, el]) => ({
    id: label,
    title: label,
    keywords: finds.get(label) ?? '',
    onRun: () => el.click(),
  }));
}

/** The window that finds an action by its name, and what opens it. Ctrl+K does so too. */
export function useActionSearch(
  hostRef: { current: HTMLElement | null },
  words: DiagramWords,
): { find: () => void; actionWindow: ReturnType<typeof CommandPalette> } {
  const id = useId();
  const [commands, setCommands] = useState<readonly Command[]>([]);
  const find = (): void => {
    const editor = hostRef.current?.closest('section');
    const palette = document.querySelector(`#${CSS.escape(id)}`);
    if (!editor || !(palette instanceof HTMLDialogElement) || palette.open) return;
    setCommands(actionsIn(editor, words));
    palette.showModal();
  };
  const findRef = useRef(find);
  useEffect(() => {
    findRef.current = find;
  });
  useEffect(() => {
    const editor = hostRef.current?.closest('section');
    const press = (event: KeyboardEvent): void => {
      const { target } = event;
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      if (event.altKey || event.shiftKey) return;
      // A window has the keys to itself, as this one does
      if (target instanceof Element && target.closest(`${WRITES}, dialog`) !== null) return;
      event.preventDefault();
      findRef.current();
    };
    editor?.addEventListener('keydown', press);
    return () => {
      editor?.removeEventListener('keydown', press);
    };
  }, [hostRef]);
  const actionWindow = (
    <CommandPalette
      id={id}
      title={words.actions}
      searchLabel={words.findAction}
      commands={commands}
      countText={words.actionCount}
    />
  );
  return { find, actionWindow };
}
