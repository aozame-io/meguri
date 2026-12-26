/** How far a workflow is, on its drawing: each step looks like the state that it is in. */
import type { Diagram, Line, Look, Shape } from '../model';

/** How a step or a line looks in a state. What is left out stays as it is drawn. */
export type StepState = Partial<
  Pick<Look, 'fill' | 'stroke' | 'strokeWidth' | 'dash' | 'opacity'>
> & {
  /** The state in a word or two, below the text of the step: not everybody tells the colors apart. */
  readonly says?: string | undefined;
};
/** The state of steps and lines, by their ids. */
export type StepStates = Readonly<Record<string, StepState | undefined>>;

const SMALL = 0.85;
function inState<T extends Shape | Line>(thing: T, { says = '', ...look }: StepState): T {
  const { size } = thing.textLook;
  const line = `${thing.text.length === 0 ? '' : '\n'}${says}`;
  return {
    ...thing,
    look: { ...thing.look, ...look },
    text:
      says === '' ? thing.text : [...thing.text, { text: line, size: Math.round(size * SMALL) }],
  };
}

/** The drawing with its steps in these states: for a picture, and not to be saved as the drawing. */
export function withStates(diagram: Diagram, states: StepStates): Diagram {
  const known = new Map(Object.entries(states));
  if (known.size === 0) return diagram;
  const pages = diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((thing) => {
      const state = known.get(thing.id);
      return state === undefined || thing.kind === 'layer' ? thing : inState(thing, state);
    }),
  }));
  return { ...diagram, pages };
}
