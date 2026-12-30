/** What a built page needs for the keys: a part of `scriptParts.ts`. */
export const ON_KEY = `
/** The key with those that are held: Ctrl+Shift+K. */
function pressOf({ key, code, ctrlKey, metaKey, altKey, shiftKey }) {
  const ctrl = ctrlKey || metaKey;
  const own = ctrl || altKey ? /^(?:Key|Digit)(.)$/.exec(code)?.[1] : undefined;
  const shift = shiftKey && (ctrl || altKey || key.length > 1);
  return [ctrl && 'Ctrl', altKey && 'Alt', shift && 'Shift', own ?? key].filter(Boolean).join('+').toLowerCase();
}
function onKey(screen, key, act) {
  document.addEventListener('keydown', (event) => {
    if (!isFront(screen) || event.repeat || pressOf(event) !== key.toLowerCase()) return;
    if (event.target.closest('input, textarea, select')) return;
    if (['Enter', ' '].includes(event.key) && event.target.closest('button, a')) return;
    // Only one screen hears it
    event.stopImmediatePropagation();
    event.preventDefault();
    act();
  });
}
`;
