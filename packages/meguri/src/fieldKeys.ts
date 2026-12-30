/** The keys in the field of a block of Markdown. */
import type { Writing } from './useWriting';
import { entered, indented, linked, marked, type Field } from './writing';

const fieldOf = (area: HTMLTextAreaElement): Field => ({
  text: area.value,
  start: area.selectionStart,
  end: area.selectionEnd,
});
const isFirstLine = ({ text, start }: Field): boolean => !text.slice(0, start).includes('\n');
const isLastLine = ({ text, end }: Field): boolean => !text.slice(end).includes('\n');

/** The keys in the field that do more than a letter. `true` when it did something. */
export function onFieldKey(event: KeyboardEvent, writing: Writing): boolean {
  const { fieldRef, at, all = [] } = writing;
  const area = fieldRef.current;
  if (area === null || at === undefined) return false;
  const field = fieldOf(area);
  const isBare = field.start === field.end && !event.shiftKey && !event.altKey;
  const held = event.ctrlKey || event.metaKey;
  if (held) {
    const key = event.key.toLowerCase();
    if (event.shiftKey || event.altKey) return false;
    if (key === 'enter') writing.end();
    else if (key === 'b') writing.put(marked(field, '**'));
    else if (key === 'i') writing.put(marked(field, '*'));
    else if (key === 'e') writing.put(marked(field, '`'));
    else if (key === 'k') writing.put(linked(field));
    else return false;
    return true;
  }
  switch (event.key) {
    case 'Escape': {
      writing.end();
      return true;
    }
    case 'Enter': {
      if (event.shiftKey || event.altKey) return false;
      const next = entered(field);
      if (next === undefined) return false;
      if ('parts' in next) writing.part(next.parts);
      else writing.put(next.field);
      return true;
    }
    case 'Tab': {
      const next = indented(field, event.shiftKey ? -1 : 1);
      if (next !== undefined) writing.put(next);
      return next !== undefined;
    }
    case 'Backspace': {
      if (!isBare || field.start > 0 || at === 0) return false;
      writing.merge();
      return true;
    }
    case 'ArrowUp': {
      if (!isBare || !isFirstLine(field) || at === 0) return false;
      writing.begin(at - 1);
      return true;
    }
    case 'ArrowDown': {
      if (!isBare || !isLastLine(field) || at === all.length - 1) return false;
      writing.begin(at + 1, 0);
      return true;
    }
    default: {
      return false;
    }
  }
}
