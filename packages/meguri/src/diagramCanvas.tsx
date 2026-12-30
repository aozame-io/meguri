/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  createStage,
  newDiagram,
  workflowOf,
  type Diagram,
  type Screens,
  type Stage,
  type WorkflowRules,
  type WorkflowStep,
  ThingId,
  sure,
} from '@meguri-dev/core';

import { createPortal, Fragment, useEffect, useId, useMemo, useRef, type ReactNode } from '#jsx';

import { BackToDrawing } from './backToDrawing';
import { cx } from './cx';
import { createEchoes } from './echoes';
import { shownOf } from './panels';
import type { Canvas } from './useCanvas';

import '@meguri-dev/core/stage.css';

export type DiagramCanvasProps = {
  /** What is drawn here, in a few words, for screen readers. */
  label: string;
  /** From `useCanvas`: what the buttons and fields of the app work with. */
  canvas: Canvas;
  /** The drawing, when the app keeps it. Another one than was passed to `onChange` last is opened anew, without a way back to the one before. */
  diagram?: Diagram;
  /** The drawing to begin with, when the canvas keeps it itself. */
  defaultDiagram?: Diagram;
  /** An edit was made: once for each step that can be undone, not while something is dragged. */
  onChange?: (diagram: Diagram) => void;
  /** Ctrl+S or ⌘S on the drawing. Left out, the key is the browser's. */
  onSave?: (diagram: Diagram) => void;
  /** The steps, or the fields of a form, that there are; which of them may be joined; and what is still wrong. */
  workflow?: WorkflowRules;
  /** Draws a step as a part of the app, such as a card or a field of a form, in the place of its shape. It is only looked at: a press chooses the step. With `null` the step stays as it is drawn. */
  content?: (step: WorkflowStep) => ReactNode;
  /** Real screens in the drawing, as in `DiagramEditor`. */
  screens?: Screens;
  /** To look at: it can be moved and zoomed, not changed. */
  readOnly?: boolean;
  /** What is drawn stays as it is, and only its places can be changed: shapes are moved, and lines bent. */
  movesOnly?: boolean;
  /** What the drawing is on in the dark theme: `theme` for dark paper, `white` for white paper and the colors of the file. */
  paper?: 'theme' | 'white';
  /** Words in place of ours, in the language of the app: for screen readers, and on the button that leads back to the drawing. */
  words?: Partial<CanvasWords>;
  /** For its place on the page. It fills the element around it. */
  className?: string | undefined;
};
type CanvasWords = {
  /** How the keyboard is used here. */
  help: string;
  /** The name of the field in which the text of a step is typed. */
  typing: string;
  /** The button that is there while nothing of the drawing is in sight. */
  back: string;
};
const WORDS: CanvasWords = {
  help: 'Enter chooses the first item, Tab the next one. The arrow keys move it, letters change its text, and Delete takes it away. Escape lets go of it.',
  typing: 'Text',
  back: 'Back to the drawing',
};

/** While something new is dragged in, each move of it has an id of its own. What is still dragged may stay with the one it has. */
function forget({ editor }: Stage, places: Map<ThingId, HTMLElement>): void {
  if (editor.state().draft !== undefined) return;
  const known = new Set(editor.page().things.map(({ id }) => id));
  [...places.keys()]
    .filter((id) => !known.has(id))
    .forEach((id) => {
      places.delete(id);
    });
}

/**
 * Only the drawing of the editor, without its bar and panels, for an app that has its own. It needs no `UiProvider`.
 * `useCanvas` joins the two.
 */
export function DiagramCanvas(props: DiagramCanvasProps) {
  const { label, canvas, diagram, content, readOnly = false } = props;
  const { paper = 'theme', className } = props;
  const { stage, holder } = canvas;
  const words = { ...WORDS, ...props.words };
  const helpId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  /** Where the app draws each step, by its id. */
  const places = useMemo(() => new Map<ThingId, HTMLElement>(), []);
  // What the stage calls later is what the app passes now
  const latestRef = useRef({
    props,
    words,
    given: diagram,
    shown: diagram,
    echoes: createEchoes(),
  });
  useEffect(() => {
    latestRef.current.props = props;
    latestRef.current.words = words;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return undefined;
    const now = latestRef.current;
    const { screens } = now.props;
    let before: readonly unknown[] = [];
    const made: { stage?: Stage } = {};
    let placed = 0;
    const next = createStage(host, {
      diagram: now.shown ?? now.props.defaultDiagram ?? newDiagram(),
      fixed: now.props.readOnly === true,
      words: () => ({ newText: '', typing: now.words.typing }),
      workflow: () => now.props.workflow,
      onlySteps: () => now.props.workflow !== undefined,
      only: () => (now.props.movesOnly === true ? 'places' : undefined),
      staysInSight: true,
      save() {
        const { onSave } = now.props;
        return onSave && (() => onSave(next.editor.diagram()));
      },
      ...(screens && { screens: (...asked) => now.props.screens?.(...asked) }),
      ...(now.props.content && {
        stepContent(id) {
          const place = places.get(id) ?? document.createElement('div');
          if (!places.has(id)) placed += 1;
          places.set(id, place);
          return place;
        },
      }),
      onChange(changed) {
        now.shown = changed;
        now.echoes.told(changed);
        now.props.onChange?.(changed);
      },
      onState() {
        const { stage: ours } = made;
        if (ours === undefined) return;
        const state = ours.editor.state();
        const seen = [...shownOf(state), state.view.scale, ours.commands.isLost(), placed];
        if (seen.every((value, i) => value === before[i])) return;
        before = seen;
        forget(ours, places);
        holder.changed();
      },
    });
    made.stage = next;
    now.shown = next.editor.diagram();
    holder.hold(next);
    next.commands.fit();
    next.appear();
    // Its room changes, such as when a tablet is turned
    const room = new ResizeObserver(() => next.commands.refit());
    room.observe(host);
    return () => {
      room.disconnect();
      holder.hold(undefined);
      next.destroy();
      places.clear();
    };
  }, [holder, places]);
  useEffect(() => {
    stage?.editor.set({ fixed: readOnly, whitePaper: paper === 'white' });
  }, [stage, readOnly, paper]);
  useEffect(() => {
    const now = latestRef.current;
    // It runs for a new stage too, which has this drawing already
    if (diagram === undefined || stage === undefined || diagram === now.given) return;
    now.given = diagram;
    if (now.echoes.isBack(diagram) || diagram === now.shown) return;
    now.shown = diagram;
    stage.editor.open(diagram);
    stage.commands.fit();
  }, [stage, diagram]);
  // Another check may find something else in the same drawing
  useEffect(() => {
    stage?.editor.set({});
    // What the app shows of the problems is read again too
    holder.changed();
  }, [stage, holder, props.workflow?.check]);

  const steps =
    stage === undefined || content === undefined
      ? []
      : workflowOf(stage.editor.diagram(), stage.editor.place()).steps;
  return (
    <div className={cx('meguri-room', className)}>
      {/* The drawing is put in here by the stage of @meguri-dev/core: nothing is drawn inside */}
      <div
        ref={hostRef}
        className="meguri-canvas"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: it goes through the shapes and moves them
        tabIndex={0}
        role="application"
        aria-label={label}
        aria-describedby={readOnly ? undefined : helpId}
      />
      <BackToDrawing stage={stage} title={words.back} />
      <div id={helpId} hidden>
        {words.help}
      </div>
      {steps.map((step) => {
        const place = places.get(sure(ThingId, step.id));
        return place === undefined ? null : (
          <Fragment key={step.id}>{createPortal(content?.(step), place)}</Fragment>
        );
      })}
    </div>
  );
}
