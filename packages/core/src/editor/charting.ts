/** What is asked of the chart that is chosen. */
import type { Chart } from '../chart';
import type { Editor } from './editor';
import { patched } from './edits';

export function chartCommands(editor: Editor) {
  const chosen = () => {
    const [thing, ...others] = editor.chosen();
    return thing?.kind === 'shape' && others.length === 0 ? thing : undefined;
  };
  return {
    /** Nothing where no chart is chosen, or more than one thing. */
    chart: (): Chart | undefined => chosen()?.chart,
    /** Another chart in its place. What is typed one after the other, under the same `group`, is undone together. */
    setChart(chart: Chart, group?: string): void {
      const thing = chosen();
      if (thing?.chart === undefined) return;
      editor.edit(
        (page) =>
          patched(page, [thing.id], (one) => (one.kind === 'shape' ? { ...one, chart } : one)),
        group === undefined ? {} : { group: `${group} ${thing.id}` },
      );
    },
  };
}
