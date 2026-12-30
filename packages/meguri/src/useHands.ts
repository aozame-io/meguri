/** The pointer on a table: chooses cells, pulls columns wider, and points at cells for the sum that is written. */
import { useEffect, useLayoutEffect, useRef } from '#jsx';

import {
  columnBy,
  isWithin,
  LEAST_WIDTH,
  LETTERS,
  MOST_WIDTH,
  NUMBERS,
  ROW,
  widthFor,
  type Place,
} from './cellsPlaces';
import type { CellsDone } from './useCells';
import type { Writer } from './useWriter';

/** So near to the end of a column, its width is pulled. */
const GRIP = 5;
type Hit = Place & {
  readonly area: 'cell' | 'letters' | 'numbers' | 'corner';
  readonly grip?: number;
};

export type Pulled = { readonly column: number; readonly width: number };
/** The last line and column that cells are pulled on to. */
export type Reach = { readonly bottom: number; readonly right: number };
type HandsProps = {
  done: CellsDone;
  writer: Writer;
  readOnly: boolean;
  scrollRef: { readonly current: HTMLDivElement | null };
  edges: readonly number[];
  lines: number;
  /** How many lines stay in sight, and the height of all that does. */
  frozen: number;
  topRoom: number;
  /** Is told when something else may be in sight. */
  look: () => void;
  onPull: (pulled: Pulled | undefined) => void;
  onReach: (reach: Reach | undefined) => void;
};

/** The fields in the table are not for choosing cells. */
const isOwn = ({ target }: Event): boolean =>
  target instanceof Element && target.closest('input, textarea, button') === null;
const isCorner = ({ target }: Event): boolean =>
  target instanceof Element && target.closest('[data-grip]') !== null;
/** Follows the pointer that went down until it is let go. */
const dragOf =
  ({ pointerId }: PointerEvent) =>
  (onMove: (next: PointerEvent) => void, onEnd?: () => void): void => {
    const over = new AbortController();
    const { signal } = over;
    const move = (next: PointerEvent): void => {
      if (next.pointerId === pointerId) onMove(next);
    };
    const stop = (next: PointerEvent): void => {
      if (next.pointerId !== pointerId) return;
      over.abort();
      onEnd?.();
    };
    document.addEventListener('pointermove', move, { signal });
    document.addEventListener('pointerup', stop, { signal });
    document.addEventListener('pointercancel', stop, { signal });
  };

/** Listens for the pointer. The frameworks type and time these events each in its own way. */
export function useHands(props: HandsProps): void {
  const {
    done,
    writer,
    readOnly,
    scrollRef,
    edges,
    lines,
    frozen,
    topRoom,
    look,
    onPull,
    onReach,
  } = props;
  const { cells, chosen, span } = done;
  const xOf = (column: number): number => edges[column] ?? edges.at(-1) ?? 0;
  const widthAt = (column: number): number => xOf(column + 1) - xOf(column);

  const hitOf = ({ clientX, clientY }: MouseEvent): Hit => {
    const scroll = scrollRef.current;
    const box = scroll?.getBoundingClientRect();
    const x = clientX - (box?.left ?? 0);
    const y = clientY - (box?.top ?? 0);
    const inside = x - NUMBERS + (scroll?.scrollLeft ?? 0);
    const column = columnBy(edges, inside);
    const isHead = frozen === 1 && y >= LETTERS && y < LETTERS + ROW;
    const under = frozen + Math.floor((y - topRoom + (scroll?.scrollTop ?? 0)) / ROW);
    const line = isHead ? 0 : Math.min(lines - 1, Math.max(0, under));
    if (y < LETTERS) {
      if (x < NUMBERS) return { area: 'corner', line, column };
      const grip = [column - 1, column].find(
        (one) => one >= 0 && Math.abs(xOf(one + 1) - inside) <= GRIP,
      );
      return { area: 'letters', line, column, ...(grip !== undefined && { grip }) };
    }
    return { area: x < NUMBERS ? 'numbers' : 'cell', line, column };
  };
  const chooseBy = ({ area, line, column }: Hit, from: Place): void => {
    const [low, far] = [Math.max(0, done.lines - 1), Math.max(0, done.width - 1)];
    if (area === 'corner') done.choose({ line: 0, column: 0 }, { line: low, column: far }, true);
    else if (area === 'letters')
      done.choose({ line: 0, column: from.column }, { line: low, column }, true);
    else if (area === 'numbers')
      done.choose({ line: from.line, column: 0 }, { line, column: Math.max(far, 0) }, true);
    else done.choose(from, { line, column });
  };
  /** For a drag, which goes on while the table changes. */
  const freshRef = useRef({ hitOf, chooseBy, done, writer });
  /** The chosen cells go on, down or to the right: whichever way the pointer is further. */
  const reachOf = (event: PointerEvent): Reach | undefined => {
    const { used } = freshRef.current.done;
    const { line, column } = freshRef.current.hitOf(event);
    const [down, across] = [line - used.bottom, column - used.right];
    if (down <= 0 && across <= 0) return undefined;
    const isDown = down * ROW >= xOf(column) - xOf(used.right);
    return isDown ? { bottom: line, right: used.right } : { bottom: used.bottom, right: column };
  };
  const pullOn = (event: PointerEvent): void => {
    writer.commit();
    writer.focus();
    const now: { reach: Reach | undefined } = { reach: undefined };
    dragOf(event)(
      (next) => {
        const scroll = scrollRef.current;
        const box = scroll?.getBoundingClientRect();
        // At the edge it goes on to what is not in sight yet
        if (box !== undefined && next.clientY > box.bottom - ROW) scroll?.scrollBy(0, ROW);
        if (box !== undefined && next.clientX > box.right - ROW) scroll?.scrollBy(ROW * 2, 0);
        now.reach = reachOf(next);
        onReach(now.reach);
      },
      () => {
        onReach(undefined);
        if (now.reach !== undefined) freshRef.current.done.pullOn(now.reach);
      },
    );
  };
  const onDown = (event: PointerEvent): void => {
    if (!readOnly && event.button === 0 && isCorner(event)) {
      pullOn(event);
      return;
    }
    if (event.pointerType === 'touch' || event.button !== 0 || !isOwn(event)) return;
    const scroll = scrollRef.current;
    if (scroll === null) return;
    const hit = hitOf(event);
    // The bars for scrolling are not ours
    const box = scroll.getBoundingClientRect();
    if (
      event.clientX - box.left > scroll.clientWidth ||
      event.clientY - box.top > scroll.clientHeight
    )
      return;
    const drag = dragOf(event);
    const { grip } = hit;
    if (grip !== undefined && !readOnly) {
      const begun = widthAt(grip);
      const widthBy = (next: PointerEvent): number =>
        Math.round(
          Math.min(MOST_WIDTH, Math.max(LEAST_WIDTH, begun + next.clientX - event.clientX)),
        );
      const now = { width: begun };
      drag(
        (next) => {
          now.width = widthBy(next);
          onPull({ column: grip, width: now.width });
        },
        () => {
          onPull(undefined);
          if (now.width !== begun) freshRef.current.done.widen(grip, now.width);
        },
      );
      return;
    }
    if (hit.area === 'cell' && writer.mayPoint()) {
      writer.point(hit, hit);
      drag((next) => freshRef.current.writer.point(hit, freshRef.current.hitOf(next)));
      return;
    }
    writer.commit();
    writer.focus();
    const from = event.shiftKey ? chosen.at : hit;
    chooseBy(hit, from);
    const said = { line: hit.line, column: hit.column };
    drag((next) => {
      const { area: _, ...to } = freshRef.current.hitOf(next);
      if (to.line === said.line && to.column === said.column) return;
      Object.assign(said, { line: to.line, column: to.column });
      freshRef.current.chooseBy({ area: hit.area, line: to.line, column: to.column }, from);
    });
  };
  const onTap = (event: MouseEvent, isTouch: boolean): void => {
    if (!isTouch || !isOwn(event) || isCorner(event)) return;
    const hit = hitOf(event);
    const isAgain =
      hit.area === 'cell' && hit.line === chosen.at.line && hit.column === chosen.at.column;
    if (isAgain && !writer.isWriting) writer.begin();
    else if (hit.area === 'cell' && writer.mayPoint()) writer.point(hit, hit);
    else {
      writer.commit();
      chooseBy(hit, hit);
    }
  };
  const onTwice = (event: MouseEvent): void => {
    if (!isOwn(event)) return;
    if (isCorner(event)) {
      done.pullDown();
      return;
    }
    const { area, grip } = hitOf(event);
    if (grip !== undefined && !readOnly) done.widen(grip, widthFor(cells, grip));
    else if (area === 'cell' && !readOnly) writer.begin();
  };
  /** The menu is for what is under the pointer. */
  const onMenu = (event: MouseEvent): void => {
    if (!isOwn(event)) return;
    writer.commit();
    const hit = hitOf(event);
    const isIn =
      (hit.area === 'letters' || isWithin(span, { ...hit, line: hit.line })) &&
      (hit.area === 'letters' ? hit.column >= span.left && hit.column <= span.right : true);
    if (!isIn) chooseBy(hit, hit);
  };

  const handling = { look, onDown, onTap, onTwice, onMenu };
  const handlingRef = useRef(handling);
  useLayoutEffect(() => {
    freshRef.current = { hitOf, chooseBy, done, writer };
    handlingRef.current = handling;
  });
  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return undefined;
    const gone = new AbortController();
    const { signal } = gone;
    const now = () => handlingRef.current;
    const last = { isTouch: false };
    scroll.addEventListener('scroll', () => now().look(), { signal, passive: true });
    scroll.addEventListener(
      'pointerdown',
      (event) => {
        last.isTouch = event.pointerType === 'touch';
        now().onDown(event);
      },
      { signal },
    );
    scroll.addEventListener(
      'mousedown',
      (event) => {
        // The keyboard stays with the field over the cell
        const { target } = event;
        if (target instanceof Element && target.closest('input, textarea') === null)
          event.preventDefault();
      },
      { signal },
    );
    scroll.addEventListener('click', (event) => now().onTap(event, last.isTouch), { signal });
    scroll.addEventListener('dblclick', (event) => now().onTwice(event), { signal });
    scroll.addEventListener('contextmenu', (event) => now().onMenu(event), {
      signal,
      capture: true,
    });
    const sizes = new ResizeObserver(() => now().look());
    sizes.observe(scroll);
    return () => {
      gone.abort();
      sizes.disconnect();
    };
  }, [scrollRef]);
}
