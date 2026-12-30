/** Cards and rows that are added to a design. */
import { NO_THING, sure, ThingId } from '../brands';
import { newRow } from '../editor/dataRows';
import type { Editor } from '../editor/editor';
import { patched } from '../editor/edits';
import { newId } from '../id';
import { plain, richOf, type Page, type Shape } from '../model';
import type { Speech } from './speech';

const isShape = (page: Page, id: ThingId): Shape | undefined =>
  page.things.find((thing): thing is Shape => thing.id === id && thing.kind === 'shape');

/** A row below all others of a card, chosen so that it can be typed over. */
export function addDesignRow(editor: Editor, card: ThingId, text: string): void {
  const shape = isShape(editor.page(), card);
  if (shape === undefined || editor.state().fixed) return;
  const row = newRow(card, text, shape.box.width, shape.box.height);
  editor.edit(
    (page) => {
      const last = page.things.findLastIndex(({ id, parent }) => id === card || parent === card);
      return { ...page, things: page.things.toSpliced(last + 1, 0, row) };
    },
    { select: [row.id] },
  );
}

/** Writes another text into a row. */
export function writeDesignRow(editor: Editor, row: ThingId, text: string): void {
  if (editor.state().fixed) return;
  editor.edit((page) =>
    patched(page, [row], (one) => (one.kind === 'shape' ? { ...one, text: richOf(text) } : one)),
  );
}
/** Another card like the last one of its kind, below it, with these rows. */
export function addDesignCard(
  editor: Editor,
  { meant, looks }: Speech,
  kind: string,
  name: string,
  rows: readonly string[],
): void {
  if (editor.state().fixed) return;
  const as = meant[kind];
  if (as === undefined) return;
  const own = new Set<string>(Object.values(meant));
  const page = editor.page();
  const like = page.things.findLast(
    (thing): thing is Shape => thing.kind === 'shape' && thing.means?.as === as,
  );
  const beside =
    like ??
    page.things.findLast(
      (thing): thing is Shape =>
        thing.kind === 'shape' && thing.means !== undefined && own.has(thing.means.as),
    );
  if (beside === undefined) return;
  const { box } = beside;
  const place =
    like === undefined
      ? { ...box, x: box.x + box.width + 80 }
      : { ...box, y: box.y + box.height + 40 };
  const taken = new Set(
    page.things.flatMap((thing) => (thing.kind === 'shape' ? [plain(thing.text)] : [])),
  );
  const freeName = (count = 1): string => {
    const next = count === 1 ? name : `${name} ${String(count)}`;
    return taken.has(next) ? freeName(count + 1) : next;
  };
  const card: Shape = {
    ...beside,
    id: sure(ThingId, newId()),
    text: richOf(freeName()),
    box: place,
    told: undefined,
    means: { as },
    look: like === undefined ? { ...beside.look, ...looks[kind] } : beside.look,
  };
  const made = rows.map((row, i) => newRow(card.id, row, box.width, 1000 + i * 30));
  editor.edit((now) => ({ ...now, things: [...now.things, card, ...made] }), {
    select: [card.id],
  });
}

/** The card of a design that a chosen thing is, or lies in. */
export function cardOf(
  page: Page,
  id: ThingId | undefined,
  { meant }: Speech,
): ThingId | undefined {
  const all = new Set<string | undefined>(Object.values(meant));
  const isCard = (one: Shape | undefined): boolean =>
    one?.means !== undefined && all.has(one.means.as);
  const shape = isShape(page, id ?? NO_THING);
  if (shape === undefined || isCard(shape)) return shape?.id;
  return isCard(isShape(page, shape.parent ?? NO_THING)) ? shape.parent : undefined;
}
