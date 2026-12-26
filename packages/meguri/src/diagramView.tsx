/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { drawSvg, guessed, withStates, type Diagram, type StepStates } from '@meguri-dev/core';

import { useLayoutEffect, useMemo, useState } from '#jsx';

export type DiagramViewProps = {
  /** What the drawing shows, in a few words, for screen readers. */
  label: string;
  /** The drawing, as `readDiagram` or `diagramFromWorkflow` gives it. */
  diagram: Diagram;
  /** Which page, from 0. Left out, the first. */
  page?: number;
  /** How far each step is, by its id: `{ lead: { fill: '#d5e8d4', says: 'Approved' } }`. */
  states?: StepStates;
  /** What the drawing is on in the dark theme: `theme` for colors that suit dark paper, `white` for white paper and the colors of the file. */
  paper?: 'theme' | 'white';
  /** For its place on the page. It is as wide as there is room, up to its own size. */
  className?: string | undefined;
};

const NO_STATES: StepStates = {};
const WIDTH = /^<svg(?<before>[^>]*) width="(?<wide>[\d.]+)" height="[\d.]+"/u;

/**
 * Shows a drawing, and nothing more: a picture in the page, without the editor and its styles. It is there in the first HTML
 * of a server too.
 */
export function DiagramView(props: DiagramViewProps) {
  const { label, diagram, page, states = NO_STATES, paper = 'theme', className } = props;
  // A server cannot ask how wide the letters are, and the first drawing in the browser has to be the same as there
  const [canMeasure, setCanMeasure] = useState(false);
  useLayoutEffect(() => setCanMeasure(true), []);
  const svg = useMemo(
    () =>
      drawSvg(withStates(diagram, states), {
        page,
        margin: 2,
        ...(paper === 'white' ? { background: '#ffffff' } : { theme: 'auto' }),
        ...(canMeasure ? {} : { measure: guessed }),
      }),
    [diagram, page, states, paper, canMeasure],
  );
  const wide = WIDTH.exec(svg)?.groups?.['wide'] ?? '0';
  return (
    <div
      role="group"
      aria-label={label}
      className={className}
      style={{ maxWidth: `${wide}px` }}
      // oxlint-disable-next-line react/no-danger -- made by drawSvg, which escapes all that comes from the file
      dangerouslySetInnerHTML={{ __html: svg.replace(WIDTH, '<svg$<before> width="100%"') }}
    />
  );
}
