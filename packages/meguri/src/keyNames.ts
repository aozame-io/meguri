/** The shortcuts of the drawing (core/src/editor/keys.ts), as the menus show them. */
/** On a server there is neither a keyboard nor a pointer. */
const view = 'window' in globalThis ? globalThis : undefined;
const isMac = (): boolean => /Mac|iPhone|iPad/u.test(view?.navigator.platform ?? '');
/** Where a finger is the pointer there is hardly a keyboard, and little room. */
const isByFinger = (): boolean => view?.matchMedia('(pointer: coarse)').matches === true;

/** A Mac writes them as signs, always in this order. */
const SIGNS = [
  ['Alt', '⌥'],
  ['Shift', '⇧'],
  ['Ctrl', '⌘'],
] as const;
const ON_MAC: Readonly<Record<string, string>> = { Enter: '↩', Delete: '⌫' };

const KEYS = {
  save: 'Ctrl+S',
  editText: 'F2',
  cut: 'Ctrl+X',
  copy: 'Ctrl+C',
  paste: 'Ctrl+V',
  duplicate: 'Ctrl+D',
  remove: 'Delete',
  pointOut: 'Ctrl+Shift+C',
  copyLook: 'Ctrl+Alt+C',
  pasteLook: 'Ctrl+Alt+V',
  selectAll: 'Ctrl+A',
  selectMatching: 'Ctrl+Alt+A',
  selectOthers: 'Ctrl+Shift+A',
  rulers: 'Shift+R',
  outlines: 'Shift+O',
  bare: 'Ctrl+\\',
  fit: 'Shift+1',
  findAction: 'Ctrl+K',
  search: 'Ctrl+F',
  fitText: 'Ctrl+Shift+Y',
  toFront: 'Ctrl+Shift+F',
  toBack: 'Ctrl+Shift+B',
  forward: 'Ctrl+]',
  backward: 'Ctrl+[',
  group: 'Ctrl+G',
  ungroup: 'Ctrl+Shift+U',
  selectHome: 'Shift+Enter',
  addChild: 'Alt+Enter',
  addSibling: 'Alt+Shift+Enter',
  addBranch: 'Tab',
  addBeside: 'Enter',
  foldBranch: 'Ctrl+.',
  makeStack: 'Shift+A',
  makeComponent: 'Ctrl+Alt+K',
  lock: 'Ctrl+L',
  lasso: 'Q',
  eraser: 'Shift+E',
  bucket: 'Shift+B',
} as const;

/** `Ctrl+Shift+F`, or `⇧⌘F` on a Mac. */
export function written(keys: string, onMac: boolean): string {
  if (!onMac) return keys;
  const parts = keys.split('+');
  const key = parts.at(-1) ?? '';
  const signs = SIGNS.flatMap(([name, sign]) => (parts.includes(name) ? [sign] : []));
  return `${signs.join('')}${ON_MAC[key] ?? key}`;
}

/** The shortcut of an item of a menu. */
export const keysOf = (action: keyof typeof KEYS): { keys?: string } =>
  isByFinger() ? {} : { keys: written(KEYS[action], isMac()) };
/**
 * The same for what is drawn before there is a stage. Until then it is as on a server, which knows neither the computer
 * nor its pointer: React goes on with the HTML of a server only when the first drawing is the same.
 */
export const keysOnceOn = (stage: object | undefined, action: Parameters<typeof keysOf>[0]) =>
  stage === undefined ? {} : keysOf(action);
