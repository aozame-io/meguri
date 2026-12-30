/** A drawing that is one chart, for an app that has the numbers. */
import { NO_THING } from './brands';
import { CHART, soundChart, type Chart } from './chart';
import { freshShape } from './editor/newShapes';
import { newPage, type Diagram } from './model';

export type FromChartOptions = {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  /** The name of the page. */
  readonly name?: string | undefined;
};
/** A drawing of a chart, to be shown or to go on with in an editor. It is drawn for that size, so give the size that there is. */
export function diagramFromChart(
  chart: Chart,
  { width = 480, height = 300, name = 'Page-1' }: FromChartOptions = {},
): Diagram {
  const page = newPage(name);
  const shape = freshShape(CHART, page.things[0]?.id ?? NO_THING, { x: 0, y: 0, width, height });
  return {
    pages: [{ ...page, things: [...page.things, { ...shape, chart: soundChart(chart) }] }],
    kept: undefined,
  };
}
