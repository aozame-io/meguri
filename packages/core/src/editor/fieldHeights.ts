/**
 * A field of a form is as high as what the app draws in it, which only the page knows: a question goes on for a second
 * line, or a list of answers gets longer. The other fields make room for it.
 */
import { isInForm } from '../form/paper';
import type { Page } from '../model';
import { familyOf } from '../shapes/place';
import type { Editor } from './editor';
import { patched } from './edits';

export function createFieldHeights(editor: Editor, onDraw: () => void) {
  const contents = new Map<Element, string>();
  const heights = new Map<string, number>();
  /** The page that was drawn last. The app draws its fields after it, so they are compared one frame later. */
  let drawn: Page | undefined;
  const sizes = new ResizeObserver((entries) => {
    entries.forEach(({ target, borderBoxSize: [size] }) => {
      const id = contents.get(target);
      const height = Math.ceil(size?.blockSize ?? 0);
      // It has none while it is out of sight, or not drawn yet
      if (id !== undefined && height > 0) heights.set(id, height);
    });
    onDraw();
  });

  return {
    /** Whether the height of a step goes by what is drawn in it. */
    isFor: (id: string): boolean => {
      const { family } = editor.scene();
      const thing = family.byId.get(id);
      return thing !== undefined && isInForm(family, thing);
    },
    watch(id: string, content: Element): void {
      contents.set(content, id);
      sizes.observe(content);
    },
    leave(content: Element): void {
      heights.delete(contents.get(content) ?? '');
      contents.delete(content);
      sizes.unobserve(content);
    },
    /** Asked for each time that the drawing is drawn. What is dragged waits, as it may be in a form only for a moment. */
    follow(): void {
      if (heights.size === 0 || editor.state().draft !== undefined) return;
      const page = editor.page();
      if (page !== drawn) {
        drawn = page;
        onDraw();
        return;
      }
      const family = familyOf(page.things);
      const other = [...heights].flatMap(([id, height]) => {
        const thing = family.byId.get(id);
        const isOther =
          thing?.kind === 'shape' && isInForm(family, thing) && thing.box.height !== height;
        return isOther ? [id] : [];
      });
      if (other.length === 0) return;
      // It belongs to the edit that made it so, and is no step to go back to
      editor.amend((before) =>
        patched(before, other, (thing) =>
          thing.kind === 'shape'
            ? { ...thing, box: { ...thing.box, height: heights.get(thing.id) ?? thing.box.height } }
            : thing,
        ),
      );
    },
    stop: (): void => sizes.disconnect(),
  };
}
