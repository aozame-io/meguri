/** What a built page needs where several ways lead on from one place: a part of `scriptParts.ts`. */
export const CHOOSE = `
/** Asks which way to go on, where several lead on from one place. Each way is its name and what it does. */
function choose(id, ways) {
  const list = document.createElement('dialog');
  list.className = 'ways';
  ways.forEach(([name, act]) => {
    const button = document.createElement('button');
    button.textContent = name;
    button.addEventListener('click', () => {
      list.close();
      act();
    });
    list.append(button);
  });
  list.setAttribute('aria-label', byId(id).getAttribute('aria-label') ?? byId(id).textContent.trim());
  list.addEventListener('close', () => list.remove());
  // A press beside it, and no key for the screen behind it
  list.addEventListener('click', ({ target }) => target === list && list.close());
  list.addEventListener('keydown', (event) => event.stopPropagation());
  document.body.append(list);
  list.showModal();
  // Below what was pressed, or above that where there is no room, and never over the edge
  const { left, top, bottom } = byId(id).getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const below = bottom + 4;
  const down = below + list.offsetHeight <= clientHeight ? below : top - list.offsetHeight - 4;
  list.style.left = \`\${Math.max(0, Math.min(left, clientWidth - list.offsetWidth))}px\`;
  list.style.top = \`\${Math.max(0, down)}px\`;
}
`;
