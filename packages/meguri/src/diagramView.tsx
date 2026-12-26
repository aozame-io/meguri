/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  drawSvg,
  guessed,
  withStates,
  workflowOf,
  type Diagram,
  type StepStates,
  type WorkflowStep,
} from '@meguri-dev/core';

import { useLayoutEffect, useMemo, useRef, useState } from '#jsx';

export type DiagramViewProps = {
  /** What the drawing shows, in a few words, for screen readers. */
  label: string;
  /** The drawing, as `readDiagram` or `diagramFromWorkflow` gives it. */
  diagram: Diagram;
  /** Which page, from 0. Left out, the first. */
  page?: number;
  /** How far each step is, by its id: `{ lead: { fill: '#d5e8d4', says: 'Approved' } }`. */
  states?: StepStates;
  /** A step was pressed. With it, each step is a button, for the keyboard and screen readers too, and a link on a step is left out. */
  onPress?: (step: WorkflowStep) => void;
  /** What the drawing is on in the dark theme: `theme` for colors that suit dark paper, `white` for white paper and the colors of the file. */
  paper?: 'theme' | 'white';
  /** For its place on the page. It is as wide as there is room, up to its own size. */
  className?: string | undefined;
};

const NO_STATES: StepStates = {};
const WIDTH = /^<svg(?<before>[^>]*) width="(?<wide>[\d.]+)" height="[\d.]+"/u;

/** What each step is called as a button: its text and its state, or what kind of step it is. */
const namesOf = (diagram: Diagram, page?: number): Record<string, string> =>
  Object.fromEntries(
    workflowOf(diagram, page).steps.map(({ id, text, kind }) => [
      id,
      text.replaceAll(/\s+/gu, ' ').trim() || kind,
    ]),
  );

/** The drawing without the links of these: a link cannot be in a button. */
const unlinked = (diagram: Diagram, buttons: Record<string, string>): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((thing) =>
      Object.hasOwn(buttons, thing.id) ? { ...thing, link: undefined } : thing,
    ),
  })),
});

type Happened = { target: EventTarget | null };
const buttonAt = ({ target }: Happened): SVGElement | null =>
  target instanceof Element ? target.closest<SVGElement>('[data-thing]') : null;
const idAt = (event: Happened): string | undefined => buttonAt(event)?.dataset['thing'];

/**
 * Shows a drawing, and nothing more: a picture in the page, without the editor and its styles. It is there in the first HTML
 * of a server too.
 */
export function DiagramView(props: DiagramViewProps) {
  const { label, diagram, page, states = NO_STATES, onPress, paper = 'theme', className } = props;
  const isPressed = onPress !== undefined;
  const ref = useRef<HTMLDivElement>(null);
  const focusedRef = useRef<string | undefined>(undefined);
  // A server cannot ask how wide the letters are, and the first drawing in the browser has to be the same as there
  const [canMeasure, setCanMeasure] = useState(false);
  useLayoutEffect(() => setCanMeasure(true), []);
  const svg = useMemo(() => {
    const seen = withStates(diagram, states);
    const buttons = isPressed ? namesOf(seen, page) : {};
    return drawSvg(isPressed ? unlinked(seen, buttons) : seen, {
      page,
      margin: 2,
      buttons,
      ...(paper === 'white' ? { background: '#ffffff' } : { theme: 'auto' }),
      ...(canMeasure ? {} : { measure: guessed }),
    });
  }, [diagram, page, states, isPressed, paper, canMeasure]);
  // Another state draws all of it anew, and the step that was pressed has the focus still
  useLayoutEffect(() => {
    const id = focusedRef.current;
    const { activeElement } = document;
    if (id === undefined || (activeElement !== null && activeElement !== document.body)) return;
    ref.current
      ?.querySelector<SVGElement>(`[role="button"][data-thing="${CSS.escape(id)}"]`)
      ?.focus({ preventScroll: true });
  }, [svg]);

  const press = (event: Happened): boolean => {
    const id = idAt(event);
    const step = workflowOf(diagram, page).steps.find((one) => one.id === id);
    if (step !== undefined) onPress?.(step);
    return step !== undefined;
  };
  const pressing = {
    onClick: (event: Happened) => {
      press(event);
    },
    onKeyDown: (
      event: Happened & { key: string; repeat?: boolean; preventDefault: () => void },
    ) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || idAt(event) === undefined) return;
      // The space bar would scroll the page
      event.preventDefault();
      if (event.repeat !== true) press(event);
    },
    onFocusCapture: (event: Happened) => {
      focusedRef.current = idAt(event);
    },
    onBlurCapture: (event: Happened) => {
      const button = buttonAt(event);
      const id = focusedRef.current;
      // It is lost too when another drawing takes the place of this one: then the button is gone a moment later, and the next
      // one gets the focus
      queueMicrotask(() => {
        if (
          button?.isConnected === true &&
          focusedRef.current === id &&
          button !== document.activeElement
        )
          focusedRef.current = undefined;
      });
    },
  };
  const wide = WIDTH.exec(svg)?.groups?.['wide'] ?? '0';
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className={className}
      style={{ maxWidth: `${wide}px` }}
      {...(isPressed ? pressing : {})}
      // oxlint-disable-next-line react/no-danger -- made by drawSvg, which escapes all that comes from the file
      dangerouslySetInnerHTML={{ __html: svg.replace(WIDTH, '<svg$<before> width="100%"') }}
    />
  );
}
