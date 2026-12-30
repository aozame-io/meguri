/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { WAITING } from '@meguri-dev/core/internal';

import { useEffect, useRef, useState } from '#jsx';
import { CommandPalette, type Command } from '#najimu-ui';

import { FOUND_PARTS } from './findWords';
import type { DiagramWords } from './words';

const PRESSED = 'button, input[type="checkbox"]';
/** What is on the page rather than something to do, the windows with buttons of their own, what only opens a menu in a menu, and what cannot be pressed. */
const LEFT_OUT =
  '[role="application"], dialog, [role="dialog"], [role="menuitem"][aria-haspopup="menu"], :disabled';
/** Fields keep Ctrl+K: it is a key for writing on a Mac. The one that only waits beside a chosen shape does not. */
const WRITES = `input:not([type="checkbox"], [type="radio"]), textarea, [contenteditable]:not(.${WAITING})`;

/** What stands on it, without the shortcut beside it. */
const spoken = (el: Element | null): string =>
  Array.from(el?.childNodes ?? [], (one) => (one.nodeName === 'KBD' ? '' : one.textContent)).join(
    '',
  );

const nameOf = (el: Element): string => {
  const label = el instanceof HTMLInputElement ? el.closest('label') : el;
  const name = el.getAttribute('aria-label') ?? spoken(label);
  return (name === '' ? el.getAttribute('title') : name)?.trim() ?? '';
};

const shortcutOf = (el: Element): { keys?: string } => {
  const keys = el.querySelector('kbd')?.textContent;
  return keys === undefined ? {} : { keys };
};

/** All that can be pressed in the editor now, also in the menus that are closed. The buttons say it themselves, so that no list has to be kept beside them. */
function actionsIn(editor: Element, words: DiagramWords): Command[] {
  const own = words.findAction;
  const finds = new Map([
    [words.play, words.playFinds],
    [words.fromTemplate, words.templateFinds],
    [words.fromText, words.textFinds],
    [words.asText, words.asTextFinds],
    [words.present, words.presentFinds],
    [words.makeComponent, words.partFinds.component],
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
    if (label === '' || label === own || el.closest(LEFT_OUT) !== null) return;
    // The one in the menu says its shortcut too
    if (found.has(label) && el.querySelector('kbd') === null) return;
    found.set(label, el);
  });
  return Array.from(found, ([label, el]) => ({
    id: label,
    title: label,
    keywords: finds.get(label) ?? '',
    ...shortcutOf(el),
    onRun: () => el.click(),
  }));
}

const CONTROLS = 'input, select, textarea, button, summary';

/** The parts of the format panel, by their titles, by what can be set in them and by the names other tools have for them. */
function partsIn(editor: Element, words: DiagramWords): Command[] {
  const finds = new Map(FOUND_PARTS.map((part) => [words[part], words.partFinds[part]] as const));
  const panel = editor.querySelector(`aside[aria-label="${CSS.escape(words.format)}"]`);
  return Array.from(panel?.querySelectorAll<HTMLElement>('h3, h4') ?? [], (title) => {
    const name = title.textContent.trim();
    const part = title.closest('details') ?? title.closest('section');
    const inside = Array.from(
      part?.querySelectorAll('label, option') ?? [],
      (el) => el.textContent,
    );
    return {
      id: `part ${name}`,
      title: name,
      keywords: [finds.get(name) ?? '', ...inside].join(' '),
      onRun: () => {
        const summary = title.closest('summary');
        const more = panel?.querySelector<HTMLElement>('[data-more][aria-expanded="false"]');
        const isLeftOut =
          title.closest('section, [data-rest]')?.matches(':has([data-rest]), [data-rest]') === true;
        if (isLeftOut) more?.click();
        // As by hand, so that it is open for what is chosen next too
        if (summary?.closest('details')?.open === false) summary.click();
        const show = (): void => {
          part?.scrollIntoView({ block: 'start' });
          (summary ?? part?.querySelector<HTMLElement>(CONTROLS))?.focus({ preventScroll: true });
        };
        // It is there again when it is drawn anew
        if (isLeftOut) setTimeout(show, 50);
        else show();
      },
    };
  });
}

export type ActionSearch = {
  /** Opens the window. */
  find: () => void;
  actionWindow: ReturnType<typeof CommandPalette>;
};

/** The window that finds an action by its name, and what opens it. Ctrl+K does so too. */
export function useActionSearch(
  hostRef: { current: HTMLElement | null },
  words: DiagramWords,
  readOnly: boolean,
): ActionSearch {
  const [isOpen, setIsOpen] = useState(false);
  const [commands, setCommands] = useState<readonly Command[]>([]);
  const find = (): void => {
    const editor = hostRef.current?.closest('section');
    if (!editor || isOpen) return;
    setCommands([...actionsIn(editor, words), ...partsIn(editor, words)]);
    setIsOpen(true);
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
      open={isOpen}
      onClose={() => setIsOpen(false)}
      title={words.actions}
      searchLabel={words.findAction}
      commands={commands}
      countText={(count) =>
        `${words.actionCount(count)}${count > 0 || readOnly ? '' : words.actionNone}`
      }
    />
  );
  return { find, actionWindow };
}
