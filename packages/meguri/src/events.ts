/** What is used of the events of the frameworks, which each types in its own way. */
export type FieldEvent = { currentTarget: EventTarget | null };
export type KeyEvent = FieldEvent & { key: string; preventDefault: () => void };
/** A key with those that are held. */
export type HeldKeyEvent = KeyEvent & {
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};
/** A key in a field where Enter takes what was found. */
export type SearchKeyEvent = KeyEvent & { altKey: boolean; keyCode: number };
export type PressEvent = FieldEvent & {
  pointerId: number;
  button: number;
  pointerType: string;
  clientX: number;
  clientY: number;
};

/** A click: `detail` is 0 when it came from the keyboard. */
export type ClickEvent = { detail: number; altKey: boolean };
/** Something was put on the page, by that click if there was one. */
export type OnAdded = (by?: ClickEvent) => void;

export const valueOf = ({ currentTarget }: FieldEvent): string =>
  currentTarget instanceof HTMLInputElement ||
  currentTarget instanceof HTMLTextAreaElement ||
  currentTarget instanceof HTMLSelectElement
    ? currentTarget.value
    : '';

/** The files that were chosen. The field is emptied, so that the same ones can be chosen again. */
export function filesOf({ currentTarget }: FieldEvent): File[] {
  if (!(currentTarget instanceof HTMLInputElement)) return [];
  const files = [...(currentTarget.files ?? [])];
  currentTarget.value = '';
  return files;
}
