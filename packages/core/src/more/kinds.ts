/** All kinds of Mermaid in this folder. */
import { DiagramError } from '../file/error';
import { bare } from '../written/lines';
import { scaleIn, stepOn } from '../written/planPlaces';
import { planned } from '../written/planScribe';
import { APART } from './apart';
import { ARCHITECTURE } from './architecture';
import { BLOCK } from './block';
import { CONTEXT_BETA } from './contextBeta';
import { CYNEFIN } from './cynefin';
import { EVENT_MODEL } from './eventModel';
import { GIT_GRAPH } from './gitgraph';
import { INFO } from './info';
import { ISHIKAWA } from './ishikawa';
import { JOURNEY } from './journey';
import { JSON_DATA, YAML_DATA } from './jsonYaml';
import { KANBAN } from './kanban';
import type { Kind } from './kind';
import type { Late } from './later';
import { scribedBy } from './mending';
import { PACKET } from './packet';
import { PIE } from './pie';
import { QUADRANT_CHART } from './quadrant';
import { RADAR } from './radar';
import { RAILROAD } from './railroad';
import { REQUIREMENT } from './requirement';
import { SANKEY } from './sankey';
import { TIMELINE } from './timeline';
import { TREEMAP } from './treemap';
import { TREE_VIEW } from './treeview';
import { USE_CASE } from './usecase';
import { VENN } from './venn';
import { WARDLEY } from './wardley';
import { XYCHART } from './xychart';
import { ZENUML } from './zenuml';

const KINDS: readonly Kind[] = [
  PIE,
  XYCHART,
  QUADRANT_CHART,
  TIMELINE,
  JOURNEY,
  KANBAN,
  GIT_GRAPH,
  ARCHITECTURE,
  BLOCK,
  REQUIREMENT,
  SANKEY,
  PACKET,
  RADAR,
  TREEMAP,
  TREE_VIEW,
  VENN,
  ISHIKAWA,
  CYNEFIN,
  WARDLEY,
  USE_CASE,
  CONTEXT_BETA,
  EVENT_MODEL,
  RAILROAD,
  JSON_DATA,
  YAML_DATA,
  ZENUML,
  INFO,
];
const oneOf = <T extends { readonly header: RegExp }>(all: readonly T[], text: string) => {
  const start = bare(text).trimStart();
  return all.find(({ header }) => header.test(start));
};
const kindOf = (text: string): Kind | undefined => oneOf(KINDS, text);

export const LATE: Late = {
  things(text, home) {
    const apart = oneOf(APART, text);
    if (apart !== undefined) return apart.things(text, home);
    const kind = kindOf(text);
    if (kind === undefined) throw new DiagramError('this kind of Mermaid is not known here');
    const { things, says, names } = kind.tell(text, home);
    home.says?.(says, names);
    return [...things];
  },
  scribed(text, scope, home) {
    const apart = oneOf(APART, text);
    if (apart !== undefined) return apart.scribed(text, scope, home);
    const kind = kindOf(text);
    return kind && scribedBy(kind, text, scope, home);
  },
  isPlotted: (text) => kindOf(text)?.isPlotted === true,
  plans: { planned, scaleIn, stepOn },
};
