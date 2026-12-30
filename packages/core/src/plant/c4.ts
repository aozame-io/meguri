/** The C4 model in PlantUML: `Person(user, "Customer", "Buys things")`, `Container(…)`, `Rel(user, app, "Uses", "HTTPS")`. */
import {
  BOUNDARY_LOOK,
  CONTEXT_KINDS,
  isContextKind,
  OUTSIDE,
  RELATION_LOOK,
  wrapped,
} from '../written/contextKinds';
import { readLines } from '../written/lines';
import { drafting, type Sketch } from '../written/sketch';
import { PASSED, saidIn } from './text';

const NODE =
  /^(?<kind>Person|System|Container|Component)(?<form>Db|Queue)?(?<ext>_Ext)? ?\((?<inner>.*)\)$/u;
const BOUNDARY =
  /^(?:(?<scope>Enterprise|System|Container)_Boundary|Boundary|(?<node>Deployment_)?Node(?:_[LR])?) ?\((?<inner>.*)\) ?(?<open>\{)(?<close>\})?$/u;
const RELATION =
  /^(?<both>Bi)?Rel(?:_(?<way>Back|Neighbor|Back_Neighbor|[UDLR]|Up|Down|Left|Right))? ?\((?<inner>.*)\)$/u;
/** They only say how the whole is to look, or where something stands. */
const ASIDE =
  /^(?:LAYOUT_|SHOW_|HIDE_|Lay_|Add\w+Tag|Update\w+|SetPropertyHeader|AddProperty|WithoutPropertyHeader|RelIndex|increment|setIndex)\w* ?(?:\(.*\))?$/u;

/** The parts between the commas, without the quotes. Those with a name, `$tags="…"`, are by that. */
function partsOf(inner: string): { all: string[]; named: Map<string, string> } {
  const named = new Map<string, string>();
  const all = [
    ...inner.matchAll(/ *(?:\$(?<name>\w+) ?= ?)?(?:"(?<said>[^"]*)"|(?<bare>[^",]+))/gu),
  ]
    .map(({ groups }) => ({
      name: groups?.['name'],
      said: (groups?.['said'] ?? groups?.['bare'] ?? '').trim(),
      isSaid: groups?.['said'] !== undefined,
    }))
    // The space between a comma and a quote
    .filter(({ said, isSaid }) => isSaid || said !== '')
    .flatMap(({ name, said }) => {
      if (name === undefined) return [said];
      named.set(name, said);
      return [];
    });
  return { all, named };
}

export function readC4(text: string): Sketch {
  const draft = drafting();
  readLines(text, [
    [
      NODE,
      ({ kind = '', form, ext, inner = '' }) => {
        const { all, named } = partsOf(inner);
        const [id, label] = all;
        if (!isContextKind(kind) || id === undefined) return null;
        const what = CONTEXT_KINDS[kind];
        const made = named.get('techn') ?? (what.isMade ? all[2] : undefined) ?? '';
        const about = named.get('descr') ?? all[what.isMade ? 3 : 2] ?? '';
        const said = made === '' ? what.said : `${what.said}: ${made}`;
        const lines = [saidIn(label ?? id), `[${saidIn(said)}]`, wrapped(saidIn(about))];
        const shapes = { Db: 'cylinder', Queue: 'dataStorage' };
        draft.node(id, {
          label: lines.filter((line) => line !== '').join('\n'),
          shape: form === 'Db' || form === 'Queue' ? shapes[form] : 'roundedRectangle',
          look: ext === undefined ? what.look : OUTSIDE,
        });
        return true;
      },
    ],
    [
      BOUNDARY,
      ({ scope, inner = '', close }) => {
        const [id, label, type = ''] = partsOf(inner).all;
        if (id === undefined) return null;
        const said = type === '' ? (scope ?? '') : type;
        const title = saidIn(label ?? id);
        draft.openGroup(id, said === '' ? title : `${title} [${saidIn(said)}]`, {
          look: BOUNDARY_LOOK,
        });
        if (close !== undefined) draft.closeGroup();
        return true;
      },
    ],
    [/^\}$/u, () => (draft.closeGroup() ? true : null)],
    [
      RELATION,
      ({ both, way = '', inner = '' }) => {
        const { all, named } = partsOf(inner);
        const [from, to, label = '', techn = ''] = all;
        if (from === undefined || to === undefined) return null;
        const made = named.get('techn') ?? techn;
        const said = [wrapped(saidIn(label)), made === '' ? '' : `[${saidIn(made)}]`];
        const isBack = way.startsWith('Back');
        draft.edges.push({
          from: isBack ? to : from,
          to: isBack ? from : to,
          label: said.filter((line) => line !== '').join('\n'),
          start: both === undefined ? 'none' : 'classic',
          end: 'classic',
          look: RELATION_LOOK,
          isBack: /^(?:Back|Back_Neighbor|U|Up|L|Left)$/u.test(way),
        });
        return true;
      },
    ],
    [ASIDE, () => undefined],
    [PASSED, () => undefined],
  ]);
  return draft.finish();
}
