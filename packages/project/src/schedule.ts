/** The tasks as a Gantt chart of Mermaid. The table of the tasks stays the one place where they are written. */
import type { Project } from './project';

/** Signs that would end the name of a task. */
const words = (text: string): string => text.replaceAll(/[:;#,\n]/gu, ' ').trim() || '–';
/** What would be another statement at the beginning of a line. */
const TAKEN =
  /^(?:(?:title|section|click|call|href|dateFormat|axisFormat|tickInterval|includes|excludes|todayMarker|weekday|weekend|accDescription)\s|gantt|topAxis|inclusiveEndDates|acc(?:Title|Descr)|\d{4}-\d\d-\d\d|%)/iu;
function named(text: string): string {
  const name = words(text);
  return TAKEN.test(name) ? `#${String(name.codePointAt(0))};${name.slice(1)}` : name;
}

/** Nothing when no task has its days. */
export function scheduleOf({ name, phases, day }: Project): string | undefined {
  const lines = phases.flatMap(({ name: phase, tasks }) => {
    const those = tasks.flatMap(({ item, who, from, to, began, done }) => {
      if (from === undefined || to === undefined) return [];
      const isLate = to < day && done < 1;
      const state =
        done === 1 ? 'done, ' : isLate ? 'crit, ' : began === undefined ? '' : 'active, ';
      const label = named(who === '' ? item.title : `${item.title}（${who}）`);
      return [`  ${label} :${state}${item.id}, ${from}, ${to < from ? from : to}`];
    });
    return those.length === 0 ? [] : [`section ${words(phase)}`, ...those];
  });
  if (lines.length === 0) return undefined;
  return [
    'gantt',
    'dateFormat YYYY-MM-DD',
    'inclusiveEndDates',
    `title ${words(name)}`,
    ...lines,
    '',
  ].join('\n');
}
