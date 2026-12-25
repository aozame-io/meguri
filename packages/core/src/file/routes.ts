/** How the style of a cell says which way a line takes, and the other way around. */
import type { Leaning, Line } from '../model';
import { flag, type Find } from './find';

/** Of our own: the line goes around the shapes in between. diagrams.net keeps it, and draws a line with right angles. */
const AROUND = 'meguriAround';
/** Older files and some of its own layouts take the way of a style away again. */
export const STRAIGHT = 'noEdgeStyle';

const ELBOW = 'elbowEdgeStyle';
function leaningOf(find: Find): Leaning | undefined {
  const style = find('edgeStyle');
  if (style === 'entityRelationEdgeStyle') return 'across';
  if (style !== ELBOW) return undefined;
  return find('elbow') === 'vertical' ? 'down' : 'across';
}
export function routeIn(find: Find): Pick<Line, 'route' | 'leans'> {
  const style = find('edgeStyle') ?? 'none';
  if (style === '' || style === 'none' || flag(find(STRAIGHT))) return { route: 'straight' };
  const leans = leaningOf(find);
  return {
    route: flag(find(AROUND)) ? 'around' : 'orthogonal',
    ...(leans === undefined ? {} : { leans }),
  };
}
export const routeAs = ({ route, leans }: Line): Record<string, string | undefined> => ({
  edgeStyle: route === 'straight' ? 'none' : leans === undefined ? 'orthogonalEdgeStyle' : ELBOW,
  elbow: leans === undefined ? undefined : leans === 'down' ? 'vertical' : 'horizontal',
  [AROUND]: route === 'around' ? '1' : undefined,
});
