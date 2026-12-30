/** The parts of the script of a page that show another variant of a component. */

export const BECOME = `
/** Shows another variant of a component. All of them lie at its place. */
function become(name, variant) {
  const all = [...document.querySelectorAll(\`[data-of="\${name}"]\`)];
  const isFocused = all.some((element) => element === document.activeElement);
  all.forEach((element) => {
    element.hidden = element.dataset.is !== variant;
  });
  if (isFocused) all.find((element) => element.checkVisibility())?.focus({ preventScroll: true });
}
`;
export const ON_MOUSE = `
/** The mouse comes or goes. A finger does not: it is over nothing before it presses. */
function onMouse(id, event, act) {
  byId(id).addEventListener(event, ({ pointerType }) => {
    if (pointerType !== 'touch' && !byId(id).hidden) act();
  });
}
`;
