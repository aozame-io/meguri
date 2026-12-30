/** Diagrams that are made of a text, and made anew when that text is changed. */
import type { ThingId } from '../brands';
import type { Only } from '../database/only';
import { mayBeDesignFile } from '../designs/known';
import { asDesign, loadDesigns } from '../designs/later';
import { loadDrizzle } from '../drizzle/later';
import { DiagramError } from '../file/error';
import { routeFor } from '../file/fresh';
import { newId } from '../id';
import type { Page, Shape, Thing } from '../model';
import { loadLate } from '../more/later';
import { loadPlant } from '../plant/later';
import { isPlant } from '../plant/text';
import { around, familyOf } from '../shapes/place';
import { scribed } from '../written/scribe';
import {
  halfTypedLine,
  isMermaid,
  tellsDesign,
  tellsDrizzle,
  tellsTables,
  writtenThings,
} from '../written/written';
import type { Editor } from './editor';
import { retold, type Way } from './retelling';
import { gathered, scopeOf } from './tellingScope';
import { toldGroup } from './toldGroup';
import { toldPage, type Telling } from './toldPage';

const isTeller = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.told?.text !== undefined;
/** The group with the text that all of the things come from. */
function toldAround(page: Page, ids: readonly string[]): Shape | undefined {
  const family = familyOf(page.things);
  const groups = ids.map((id) => {
    const thing = family.byId.get(id);
    return thing === undefined ? undefined : [thing, ...around(family, thing)].find(isTeller);
  });
  return groups.every((group) => group === groups[0]) ? groups[0] : undefined;
}

type TellingOptions = {
  readonly stamp: (things: readonly Thing[]) => void;
  /** Whether all of a thing is on the screen. */
  readonly isInSight: (id: ThingId) => boolean;
  readonly bring: (ids: readonly ThingId[]) => void;
};
export function tellingCommands(editor: Editor, { stamp, isInSight, bring }: TellingOptions) {
  // A text can be typed or pasted from now on
  void loadPlant();
  void loadDesigns();
  void loadLate();
  void loadDrizzle();
  const way = (): Way => ({ route: routeFor(editor.diagram()), measure: editor.measure });
  /** The text of a group as the page has it now, and the page where all that it is about has its keys. */
  type Now = { readonly page: Page; readonly group: Shape };
  const cache = new WeakMap<Page, Map<string, Now>>();
  const nowOf = (page: Page, group: Shape): Now => {
    const known = cache.get(page)?.get(group.id);
    if (known !== undefined) return known;
    const scope = scopeOf(page, group);
    const found = scribed(group.told?.text ?? '', scope, { ...way(), layer: group.id });
    const mended = found === undefined ? page : gathered(page, group, scope, found.keys);
    const own = found === undefined ? group : { ...group, told: { text: found.text } };
    const now = { page: mended, group: own };
    cache.set(page, (cache.get(page) ?? new Map<string, Now>()).set(group.id, now));
    return now;
  };
  const told = (): Shape | undefined => {
    const group = toldAround(editor.page(), editor.selection());
    return group === undefined ? undefined : nowOf(editor.page(), group).group;
  };
  /** The page before somebody began to type in the text of a group, and after the last letter. */
  let writing: { group: string; before: Page; after: Page; step: string } | undefined;
  const thingsIn = (said: string): readonly Thing[] => {
    const text = asDesign(said);
    const home = { ...way(), layer: editor.layer() };
    // The screens of a flow are no parts of anything
    return editor.diagram().format === 'flow'
      ? writtenThings(text, home)
      : toldGroup(text, editor.page(), home);
  };
  return {
    /** What a text of Mermaid or PlantUML tells, or nothing for any other text; that of tables also from SQL and Drizzle. */
    toldIn(text: string, only?: Only): readonly Thing[] | undefined {
      try {
        return isMermaid(text) ||
          isPlant(text) ||
          only !== undefined ||
          tellsTables(text) ||
          tellsDrizzle(text) ||
          tellsDesign(text) ||
          mayBeDesignFile(text)
          ? thingsIn(text)
          : undefined;
      } catch {
        return undefined;
      }
    },
    /** Puts what a text tells below all that is on the page, in a group that keeps the text. Throws a `DiagramError`. */
    tell(text: string): void {
      stamp(thingsIn(text));
    },
    /**
     * The group with the text that the chosen things come from. The text says what the drawing does now, where that kind
     * of text can be written.
     */
    told,
    /** Changes the text of what is chosen, and what was made of it. Throws a `DiagramError`. */
    retell(text: string): void {
      const group = toldAround(editor.page(), editor.selection());
      if (group === undefined || editor.state().fixed) return;
      const now = nowOf(editor.page(), group);
      if (now.group.told?.text === text) return;
      const page = retold(now.page, now.group, text, way());
      editor.edit(() => page, { select: [group.id] });
    },
    /** The group of what is chosen, or else the only one on the page: its text can stand beside the drawing. */
    toldHere(): Shape | undefined {
      const chosen = told();
      if (chosen !== undefined) return chosen;
      const [group, ...others] = editor.page().things.filter(isTeller);
      return group === undefined || others.length > 0
        ? undefined
        : nowOf(editor.page(), group).group;
    },
    /**
     * The text of a group while it is typed. All until `endWriting` is one step, and each time the page is made of the one
     * before it: what a half-typed name took away is there again with its place and look. Throws a `DiagramError`.
     */
    write(id: ThingId, text: string): void {
      const page = editor.page();
      if (writing?.group !== id || writing.after !== page)
        writing = { group: id, before: page, after: page, step: `write ${newId()}` };
      const { before, step } = writing;
      const group = before.things.find((thing) => thing.id === id);
      if (group === undefined || !isTeller(group) || editor.state().fixed) return;
      const line = halfTypedLine(text, group.told?.text ?? '');
      if (line !== undefined) throw new DiagramError('the SQL breaks off there', { line });
      const now = nowOf(before, group);
      const next =
        now.group.told?.text === text ? before : retold(now.page, now.group, text, way());
      const wasInSight = isInSight(id);
      editor.edit(() => next, { group: step });
      writing = { ...writing, after: editor.page() };
      // It grows out of sight while it is written. Who looks at a part of it goes on to do so
      if (wasInSight) bring([id]);
    },
    endWriting(): void {
      writing = undefined;
    },
    /**
     * Puts what is seen on the page into a group with a text, so that both can be changed: all of it with Mermaid, and
     * the tables of a database with SQL, or as an ER diagram of Mermaid (`er`). Throws a `DiagramError`.
     */
    makeTold(telling: Telling = 'mermaid'): void {
      const { page, group } = toldPage(editor.page(), editor.layer(), way(), telling);
      editor.edit(() => page, { select: [group] });
    },
  };
}
