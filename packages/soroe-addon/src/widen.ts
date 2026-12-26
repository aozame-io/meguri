/** Space to the edges of the window. */
const SPACE = 16;

/**
 * As wide as the window, since the text column of docs pages is too narrow for a map. What stands beside the column, as
 * the table of contents does, is left free. Gives what ends it.
 */
export function widen(flow: HTMLElement): () => void {
  const column = flow.closest<HTMLElement>('#docs-root article');
  const around = flow.parentElement;
  if (column === null || around === null) return () => undefined;
  const beside = [...(column.parentElement?.children ?? [])].filter((one) => one !== column);
  const fit = (): void => {
    const own = column.getBoundingClientRect();
    const boxes = beside.map((one) => one.getBoundingClientRect()).filter(({ width }) => width > 0);
    const from = Math.max(0, ...boxes.map(({ right }) => right).filter((x) => x <= own.left + 1));
    const to = Math.min(
      document.documentElement.clientWidth,
      ...boxes.map(({ left }) => left).filter((x) => x >= own.right - 1),
    );
    const { left, right } = around.getBoundingClientRect();
    flow.style.marginLeft = `${String(from + SPACE - left)}px`;
    flow.style.marginRight = `${String(right - to + SPACE)}px`;
  };
  fit();
  const sizes = new ResizeObserver(fit);
  [document.documentElement, column, ...beside].forEach((one) => {
    sizes.observe(one);
  });
  return () => {
    sizes.disconnect();
  };
}
