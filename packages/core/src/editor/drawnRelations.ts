/** Makes the lines that were drawn between two tables say what refers to what, and lets them be lines again. */
import { add, holds, minus, type Point } from '../canvas/geometry';
import { tableAt } from '../database/only';
import { columnOf } from '../database/row';
import { databaseIn, has, type Column, type DataTable } from '../database/tables';
import { plain, richOf, type End, type Line, type Page, type Shape } from '../model';
import { familyOf, isLocked, placeOf, type Family } from '../shapes/place';
import { beforeOf, isSaid, meansOf, type Change } from './before';
import { signOf, withKey, withRows, written } from './dataRows';
import { patched } from './edits';

/** How far from a box a line may end that is meant to end there. */
const NEAR = 12;
/** The table that a line ends at, also when it was only drawn up to it. `isOne` says what else will be one. */
function shapeAt(
  family: Family,
  page: Page,
  { thing, point }: End,
  isOne: (shape: Shape) => boolean,
): Shape | undefined {
  if (thing !== undefined) {
    const own = family.byId.get(thing);
    const home = family.byId.get(own?.parent ?? '');
    return (
      tableAt(family, thing) ??
      [own, home].find((one): one is Shape => one?.kind === 'shape' && isOne(one))
    );
  }
  if (point === undefined) return undefined;
  return page.things.findLast((one): one is Shape => {
    if (one.kind !== 'shape' || one.hidden || !(tableAt(family, one.id) === one || isOne(one)))
      return false;
    const { x, y, width, height } = placeOf(family, one).box;
    const wide = { x: x - NEAR, y: y - NEAR, width: width + 2 * NEAR, height: height + 2 * NEAR };
    return holds(wide, point);
  });
}
/** The two shapes that a line goes between, where both are tables or could be. */
export function sidesOf(
  page: Page,
  line: Line,
  isOne: (shape: Shape) => boolean = () => false,
): readonly [Shape, Shape] | undefined {
  const family = familyOf(page.things);
  // A free point of a line in something else is counted from there
  if (line.hidden || isLocked(family, line)) return undefined;
  if (
    family.byId.get(line.parent ?? '')?.kind !== 'layer' &&
    [line.from, line.to].some(({ thing }) => thing === undefined)
  )
    return undefined;
  const [from, to] = [line.from, line.to].map((end) => shapeAt(family, page, end, isOne));
  return from === undefined || to === undefined ? undefined : [from, to];
}

const RATIO = /^(?<from>[1１nm*多])\s*(?:[:：対-]|to)\s*(?<to>[1１nm*多])$/iu;
const isMany = (sign = ''): boolean => !/^[1１]$/u.test(sign);

export type Joining = {
  readonly withReference: (
    page: Page,
    child: DataTable,
    parent: DataTable,
    by?: Column,
  ) => { page: Page; column: string } | undefined;
  readonly waiting: (page: Page, child: DataTable, parent: DataTable) => Column | undefined;
};
const tied = (id: string): End => ({ thing: id, at: undefined, point: undefined });
const columnAt = (end: End, table: DataTable): Column | undefined =>
  table.columns.find((one) => one.id === end.thing && !has(one, 'PK'));
const textOf = (of: Page, id: string): string =>
  plain(familyOf(of.things).byId.get(id)?.text ?? []);
const cornerOf = (page: Page, shape: Shape): Point => placeOf(familyOf(page.things), shape).box;

/**
 * The page with the line as a relation between two tables: many of the one that it goes to belong to one of the other,
 * unless a column, or what is written on it (`N:1`), says otherwise. `isTurned` makes that the other way around.
 */
export function withRelation(
  page: Page,
  line: Line,
  { withReference, waiting }: Joining,
  isTurned = false,
): Page {
  const { tables, references, crowds } = databaseIn(page);
  if (references.some(({ id }) => id === line.id) || crowds.includes(line.id)) return page;
  const shapes = sidesOf(page, line);
  const [first, second] = (shapes ?? []).map(({ id }) => tables.find((table) => table.id === id));
  if (shapes === undefined || first === undefined || second === undefined) return page;
  // A free end goes along with its table, and so does the place that it goes back to
  const kept = ({ thing, at, point }: End, table: Shape): End => ({
    thing,
    at,
    point: point && minus(point, cornerOf(page, table)),
  });
  const thing: Line = {
    ...line,
    from: kept(line.from, shapes[0]),
    to: kept(line.to, shapes[1]),
  };
  const relation = (change: Partial<Line>, rows: readonly Change[] = []): Line => ({
    ...line,
    ...change,
    means: meansOf('relation', { thing, rows }),
  });
  const put = (next: Page, made: Line): Page => patched(next, [line.id], () => made);
  const ratio = RATIO.exec(plain(line.text).trim())?.groups;
  if (ratio !== undefined && isMany(ratio['from']) && isMany(ratio['to'])) {
    const many = signOf('ERzeroToMany');
    return put(
      page,
      relation({ from: tied(first.id), to: tied(second.id), start: many, end: many }),
    );
  }
  const [ownFirst, ownSecond] = [columnAt(line.from, first), columnAt(line.to, second)];
  const saysFirst =
    ratio === undefined
      ? ownFirst === undefined && ownSecond === undefined
        ? waiting(page, second, first) === undefined && waiting(page, first, second) !== undefined
        : ownSecond === undefined
      : isMany(ratio['from']);
  const isFirst = saysFirst !== isTurned;
  const [child, parent] = isFirst ? [first, second] : [second, first];
  const made = withReference(page, child, parent, isFirst ? ownFirst : ownSecond);
  const isOnce = ratio !== undefined && !isMany(ratio['from']) && !isMany(ratio['to']);
  const drawn = made?.page.things.at(-1);
  if (made === undefined || drawn?.kind !== 'line') {
    const [one, many] = [signOf('ERmandOne'), signOf(isOnce ? 'ERzeroToOne' : 'ERzeroToMany')];
    return put(
      page,
      relation({
        from: tied(first.id),
        to: tied(second.id),
        start: isFirst ? many : one,
        end: isFirst ? one : many,
      }),
    );
  }
  const without = { ...made.page, things: made.page.things.slice(0, -1) };
  const childNow = databaseIn(without).tables.find(({ id }) => id === child.id);
  const key = childNow?.columns.find(({ id }) => id === made.column);
  const isAlone = isOnce && drawn.to.thing === key?.id && key !== undefined;
  const next = isAlone ? written(without, key.id, withKey(key, 'UK', true)) : without;
  const far = isAlone ? signOf('ERzeroToOne') : drawn.end;
  const rows = (childNow?.columns ?? []).flatMap(({ id }): Change[] => {
    const [is, was] = [textOf(next, id), textOf(page, id)];
    return is === was ? [] : [[is, was]];
  });
  const isBent = line.via.length > 0;
  return put(
    next,
    relation(
      {
        from: isFirst ? drawn.to : drawn.from,
        to: isFirst ? drawn.from : drawn.to,
        start: isFirst ? far : drawn.start,
        end: isFirst ? drawn.start : far,
        // The corners that somebody gave it stay
        ...(isBent ? {} : { leans: drawn.leans, route: drawn.route }),
      },
      rows,
    ),
  );
}

/** The page with the relation as the line that it was, and the columns of its tables as they were. */
export function freedRelation(page: Page, line: Line): Page {
  const before = beforeOf(line);
  const shapes = sidesOf(page, line);
  if (before?.thing.kind !== 'line' || shapes === undefined)
    return patched(page, [line.id], (thing) => ({ ...thing, means: undefined }));
  const was = before.thing;
  const family = familyOf(page.things);
  const back = (end: End, table: Shape): End => {
    if (end.thing === undefined && end.point !== undefined)
      return { ...end, point: add(end.point, cornerOf(page, table)) };
    const own = family.byId.get(end.thing ?? '');
    return { ...end, thing: own?.parent === table.id ? own.id : table.id };
  };
  const freed = patched(page, [line.id], (thing) =>
    thing.kind === 'line'
      ? {
          ...thing,
          from: back(was.from, shapes[0]),
          to: back(was.to, shapes[1]),
          start: was.start,
          end: was.end,
          route: was.route,
          leans: was.leans,
          means: undefined,
        }
      : thing,
  );
  const ends = new Set([line.from.thing, line.to.thing]);
  return before.rows.reduce((next, [is, old]) => columnBack(next, shapes, ends, [is, old]), freed);
}
function columnBack(
  page: Page,
  shapes: readonly Shape[],
  ends: ReadonlySet<string | undefined>,
  [is, was]: Change,
): Page {
  const ids = new Set(shapes.map(({ id }) => id));
  const rows = page.things.filter(
    (thing): thing is Shape => thing.kind === 'shape' && ids.has(thing.parent ?? ''),
  );
  const same = rows.filter(({ text }) => isSaid(plain(text), is));
  const row = same.find(({ id }) => ends.has(id)) ?? same[0];
  // Somebody changed it since: it stays, and only refers to nothing any more
  if (row === undefined) {
    const own = rows.find(({ id, text }) => ends.has(id) && has(columnOf(plain(text)), 'FK'));
    if (own === undefined) return page;
    const column = { ...columnOf(plain(own.text)), id: own.id };
    return written(page, own.id, withKey(column, 'FK', false));
  }
  if (was !== '') return patched(page, [row.id], (thing) => ({ ...thing, text: richOf(was) }));
  const isUsed = page.things.some(
    (thing) => thing.kind === 'line' && [thing.from.thing, thing.to.thing].includes(row.id),
  );
  return isUsed
    ? page
    : withRows(page, row.parent ?? '', (all) => all.filter(({ id }) => id !== row.id));
}
