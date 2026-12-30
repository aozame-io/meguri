/** What the editor does for whoever builds what was drawn: marks what is ready, keeps notes and distances, and compares. */
import type { ThingId } from '../brands';
import type { Mark } from '../canvas/marks';
import { changesFrom, linesApart, pageBefore, type Change } from '../comparing';
import { sceneOf, type Scene } from '../draw/scene';
import { isBetween, soundNote, type Note } from '../handover';
import type { Diagram, Shape } from '../model';
import { takenBack } from '../takingBack';
import type { ColorWay } from './colorWays';
import { cssIn } from './cssIn';
import type { Editor } from './editor';
import { patched } from './edits';
import { changeGlows, measureMarks, noteMarks, noteSigns, readyMarks } from './noteMarks';

/** So many rows of a note are read at once. */
const LONGEST = 60;

export function handCommands(editor: Editor) {
  let known: { was: Diagram; now: Diagram; changes: readonly Change[] } | undefined;
  let past: { of: Diagram; page: string; scene: Scene } | undefined;
  const pair = (): [ThingId, ThingId] | undefined => {
    const [one, other, third] = editor.chosen();
    return one?.kind === 'shape' && other?.kind === 'shape' && third === undefined
      ? [one.id, other.id]
      : undefined;
  };
  const only = (): Shape | undefined => {
    const [one, second] = editor.chosen();
    return one?.kind === 'shape' && second === undefined ? one : undefined;
  };
  /** How the page looked in the drawing that this one is compared with. */
  const sceneBefore = (): Scene | undefined => {
    const { earlier } = editor.state();
    const page = earlier && pageBefore(earlier, editor.page());
    if (earlier === undefined || page === undefined) return undefined;
    if (past?.of !== earlier || past.page !== page.id)
      past = {
        of: earlier,
        page: page.id,
        scene: sceneOf(page, { measure: editor.measure, live: false }),
      };
    return past.scene;
  };
  /** What changed since the drawing that it is compared with. */
  const changes = (): readonly Change[] | undefined => {
    const [was, now] = [editor.state().earlier, editor.diagram()];
    if (was === undefined) return undefined;
    if (known?.was !== was || known.now !== now)
      known = { was, now, changes: changesFrom(was, now) };
    return known.changes;
  };
  return {
    changes,
    /** Without a drawing, it is compared with none. */
    compareWith(earlier: Diagram | undefined): void {
      editor.set({ earlier });
    },
    /** Nothing can come back to a page that is gone, or to a drawing that is only looked at. */
    canTakeBack: ({ page }: Change): boolean =>
      !editor.state().fixed && editor.diagram().pages.some(({ id }) => id === page),
    /** Makes one thing what it was in the drawing that this one is compared with. */
    takeBack(change: Change): void {
      const { earlier } = editor.state();
      if (earlier === undefined) return;
      if (editor.page().id !== change.page) editor.showPage(change.page);
      // Not in the middle of its motions, where an edit is a step of them
      editor.set({ time: undefined });
      editor.edit((page) => takenBack(earlier, page, change), { select: [change.id] });
    },
    /** The lines of the CSS of a thing that are not as they were. */
    cssChanges(id: ThingId): { gone: string[]; come: string[] } | undefined {
      const { earlier, colorWay: way } = editor.state();
      const before = sceneBefore();
      const was = before && cssIn(before, id, { styles: earlier?.styles, way });
      const now = cssIn(editor.scene(), id, { styles: editor.diagram().styles, way });
      return was === undefined || now === undefined ? undefined : linesApart(was, now);
    },
    writeColors(colorWay: ColorWay): void {
      editor.set({ colorWay });
    },
    /** Whether the notes and the distances are on the drawing. */
    showNotes(noted: boolean): void {
      editor.set({ noted });
    },
    /** Opens the note of a shape on the drawing, or closes it. */
    readNote(id: string | undefined): void {
      const { reading } = editor.state();
      if (id !== reading || id !== undefined)
        editor.set({ reading: id === reading ? undefined : id });
    },
    /** The shapes of the page that are ready, from the back to the front. */
    readyShapes: (): Shape[] =>
      editor
        .page()
        .things.flatMap((thing) => (thing.kind === 'shape' && thing.ready === true ? [thing] : [])),
    markReady(ready: boolean): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'shape' && (thing.ready === true) !== ready
            ? { ...thing, ready: ready ? true : undefined }
            : thing,
        ),
      );
    },
    /** Changes the note of the only chosen shape. One that says nothing any more is gone. */
    writeNote(change: Partial<Note>): void {
      const shape = only();
      if (shape === undefined) return;
      const note = soundNote({ text: '', tells: [], ...shape.note, ...change });
      editor.edit(
        (page) => patched(page, [shape.id], (thing) => ({ ...thing, note })),
        // What is typed is one step to go back to
        change.text === undefined ? {} : { group: `note ${shape.id}` },
      );
    },
    /** Whether the distance between the two chosen shapes stays on the drawing. Nothing where there are not two. */
    isMeasured(): boolean | undefined {
      const two = pair();
      return two && (editor.page().measures ?? []).some((one) => isBetween(one, ...two));
    },
    keepMeasure(isKept: boolean): void {
      const two = pair();
      if (two === undefined) return;
      const [from, to] = two;
      editor.edit((page) => {
        const ids = new Set(page.things.map(({ id }) => id));
        const others = (page.measures ?? []).filter(
          (one) => !isBetween(one, from, to) && ids.has(one.from) && ids.has(one.to),
        );
        const measures = isKept ? [...others, { from, to }] : others;
        return { ...page, measures: measures.length === 0 ? undefined : measures };
      });
    },
    /** What of all that is seen on the drawing. `right` is the end of the screen. */
    notedMarks(seen: (id: ThingId) => boolean, right = Infinity): Mark[] {
      const { view, noted, reading, colorWay: way } = editor.state();
      const scene = editor.scene();
      const ready = readyMarks(scene, view, seen);
      if (!noted) {
        const isRead = (id: ThingId): boolean => id === reading && seen(id);
        const read = noteMarks(scene, view, {
          seen: isRead,
          cssOf: () => '',
          most: LONGEST,
          right,
        });
        return [...ready, ...noteSigns(scene, view, seen), ...read];
      }
      const cssOf = (id: ThingId): string =>
        cssIn(scene, id, { styles: editor.diagram().styles, way }) ?? '';
      // The same id can be on another page too
      const here = (changes() ?? []).filter(({ page }) => page === editor.page().id);
      return [
        ...changeGlows(scene, view, here),
        ...ready,
        ...measureMarks(scene, view),
        ...noteMarks(scene, view, { seen, cssOf }),
      ];
    },
  };
}
