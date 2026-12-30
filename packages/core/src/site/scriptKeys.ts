/** What a built page needs for the keys and for a game controller: parts of `scriptParts.ts`. */
import { PAD_BUTTONS } from '../play/pads';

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
export const ON_PAD = `
/** The buttons of a game controller in their order. There is no event for them, so they are asked for each frame. */
function onPad(screen, button, act) {
  onPad.doings = [...(onPad.doings ?? []), { screen, button, act }];
  if (onPad.doings.length > 1) return;
  const buttons = '${PAD_BUTTONS.join(' ')}'.split(' ');
  // What is held when the page opens is no press
  let held;
  const ask = () => {
    const pads = [...(navigator.getGamepads?.() ?? [])];
    const now = pads.flatMap((pad, which) =>
      (pad?.buttons ?? []).flatMap(({ pressed }, i) => (pressed ? [\`\${which} \${buttons[i] ?? i}\`] : [])));
    const fresh = held ? now.filter((one) => !held.includes(one)) : [];
    held = now;
    fresh.forEach((one) => {
      const name = one.slice(one.indexOf(' ') + 1);
      onPad.doings.find((doing) => doing.button === name && isFront(doing.screen))?.act();
    });
    requestAnimationFrame(ask);
  };
  ask();
}
`;
