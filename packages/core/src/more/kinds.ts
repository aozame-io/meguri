/** All kinds of Mermaid in this folder. */
import { DiagramError } from '../file/error';
import { bare } from '../written/lines';
import { JOURNEY } from './journey';
import { KANBAN } from './kanban';
import type { Kind } from './kind';
import type { Late } from './later';
import { scribedBy } from './mending';
import { PIE } from './pie';
import { QUADRANT_CHART } from './quadrant';
import { TIMELINE } from './timeline';
import { XYCHART } from './xychart';

const KINDS: readonly Kind[] = [PIE, XYCHART, QUADRANT_CHART, TIMELINE, JOURNEY, KANBAN];
const kindOf = (text: string): Kind | undefined => {
  const start = bare(text).trimStart();
  return KINDS.find(({ header }) => header.test(start));
};

export const LATE: Late = {
  things(text, home) {
    const kind = kindOf(text);
    if (kind === undefined) throw new DiagramError('this kind of Mermaid is not known here');
    const { things, says } = kind.tell(text, home);
    home.says?.(says);
    return [...things];
  },
  scribed(text, scope, home) {
    const kind = kindOf(text);
    return kind && scribedBy(kind, text, scope, home);
  },
  isPlotted: (text) => kindOf(text)?.isPlotted === true,
};
