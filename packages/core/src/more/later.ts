/**
 * The kinds of Mermaid that not every drawing has. As the readers of PlantUML they are loaded beside the editor, and before a
 * file that needs them is opened. Only how each of them begins is known from the start.
 */
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import type { scaleIn, stepOn } from '../written/planPlaces';
import type { planned } from '../written/planScribe';
import type { Scope, Scribed } from '../written/scribe';
import type { Home } from '../written/things';

/** A text that begins so is one of them. An arrow behind the name makes it a line of a plain list. */
const NAMES =
  'pie|journey|timeline|quadrantChart|xychart(?:-beta)?|kanban|gitGraph|architecture(?:-beta)?|block(?:-beta)?|requirementDiagram|c4-beta|sankey(?:-beta)?|sequenceDiagram|gantt|C4(?:Context|Container|Component|Dynamic|Deployment)';
/** Words that lists of anything can begin with. These stand alone in their line. */
const ALONE =
  'packet|radar|treemap|treeView|venn|ishikawa|cynefin|wardley|usecase|eventmodeling|railroad(?:-(?:ebnf|abnf|peg))?|zenuml';
/** Data comes behind these, not only another word of a list. */
const DATA = String.raw`(?:json|yaml)(?:-beta)?[^\S\n]*\n\s*(?:[{["'#\d-]|%%|(?:direction|class|classDef|style|accTitle|accDescr)\b|[^\s:]+@\{|[^\n:]+:(?:\s|$))`;
/** All that such a text can be. */
const INFO = String.raw`info(?:\s+showInfo)?\s*(?![\s\S])`;
const BEGINS = String.raw`(?:(?:${NAMES})(?![\w-])(?![^\S\n]*-+>)|mindmap(?!\S)(?![^\S\n]*-+>)|(?:${ALONE})(?:-beta)?[^\S\n]*:?[^\S\n]*(?:%%[^\n]*)?$|${DATA}|${INFO})`;
const BEGIN = new RegExp(`(?<![\\s\\S])${BEGINS}`, 'imu');
const SOMEWHERE = new RegExp(String.raw`^[^\S\n]*${BEGINS}`, 'imu');
export const isLate = (start: string): boolean => BEGIN.test(start);
/** Whether what is changed in the drawing finds no way into such a text. */
export const isOneWay = (start: string): boolean =>
  /^(?:json|yaml|zenuml|info)\b/u.test(start) && isLate(start);
/** Whether there may be one in a text of any kind. */
export const mayHaveLate = (text: string): boolean => SOMEWHERE.test(text);

export type Late = {
  readonly things: (text: string, home: Home) => Thing[];
  readonly scribed: (text: string, scope: Scope, home: Home) => Scribed | undefined;
  /** Whether each place in the drawing follows from the text, so that all is laid out again after a change. */
  readonly isPlotted: (text: string) => boolean;
  /** What a Gantt chart asks for while its bars are moved. */
  readonly plans: {
    readonly planned: typeof planned;
    readonly scaleIn: typeof scaleIn;
    readonly stepOn: typeof stepOn;
  };
};
let late: Late | undefined;

/** For who has them from the start. */
export function keepLate(all: Late): void {
  late = all;
}
/** Without a network all else goes on, and only a text of these kinds says that it cannot be read. */
export async function loadLate(): Promise<void> {
  if (late !== undefined) return;
  try {
    const { LATE } = await import('./kinds');
    keepLate(LATE);
  } catch {
    // The next text that needs them says so
  }
}
export function lateThings(text: string, home: Home): Thing[] {
  if (late === undefined)
    throw new DiagramError('this kind of Mermaid is not loaded yet: try it again');
  return late.things(text, home);
}
export const lateScribed: Late['scribed'] = (text, scope, home) => late?.scribed(text, scope, home);
export const plansHere = (): Late['plans'] | undefined => late?.plans;
export const isPlotted = (text: string): boolean => late?.isPlotted(text) === true;
