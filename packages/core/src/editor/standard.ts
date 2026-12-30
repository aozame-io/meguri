/** How what is drawn next looks: like a shape and a line that were chosen for that. */
import { CHART } from '../chart';
import type { Line, Shape, Thing } from '../model';
import { styledLike } from '../style';
import type { Editor } from './editor';
import { asHere, softCommands } from './softening';
import { lookSeen } from './tableLooks';
import { lineOnSlide, shapeOnSlide } from './theming';

/** The shape and the line that new ones look like. */
export type Standard = { readonly shape?: Shape | undefined; readonly line?: Line | undefined };

/** They have no fill and no outline of their own, and new shapes should not lose theirs to them. */
const BARE: ReadonlySet<string> = new Set(['text', 'line', 'group', 'image', CHART]);

const softened = <T extends Shape | Line>(editor: Editor, thing: T): T => {
  const [soft] = asHere(editor, [thing]);
  return soft === undefined || soft.kind === 'layer' ? thing : { ...thing, look: soft.look };
};
/** A new shape with that look. Its form, and where its text stands, are what it was chosen for. */
export function likeStandard(editor: Editor, shape: Shape): Shape {
  const { shape: from } = editor.state().standard;
  if (from === undefined || BARE.has(shape.shape))
    return softened(editor, shapeOnSlide(shape, editor.page(), editor.diagram().styles));
  const { look, textLook, styled } = from;
  const { align, valign, beside, inset, sideways, wraps } = shape.textLook;
  return {
    ...shape,
    styled: styledLike(shape.styled, styled),
    look: { ...look, rounded: shape.look.rounded, body: look.body ?? shape.look.body },
    textLook: { ...textLook, align, valign, beside, inset, sideways, wraps },
  };
}
/** The same for a new line, which also gets the ends and the way of the other one. */
export function likeStandardLine(editor: Editor, line: Line): Line {
  const { line: from } = editor.state().standard;
  if (from === undefined)
    return softened(editor, lineOnSlide(line, editor.page(), editor.diagram().styles));
  const {
    look,
    textLook,
    styled,
    route,
    leans,
    apart,
    upright,
    curved,
    start,
    end,
    flow,
    jump,
    body,
  } = from;
  return {
    ...line,
    styled: styledLike(line.styled, styled),
    look,
    textLook,
    route,
    leans,
    apart,
    upright,
    curved,
    start,
    end,
    flow,
    jump,
    body,
  };
}

export function standardCommands(editor: Editor) {
  const models = (): Exclude<Thing, { kind: 'layer' }>[] =>
    editor
      .chosen()
      .filter((thing) => thing.kind !== 'layer')
      .filter((thing) => thing.kind === 'line' || !BARE.has(thing.shape));
  return {
    ...softCommands(editor),
    canSetStandard: (): boolean => !editor.state().fixed && models().length > 0,
    /** From now on new shapes look like the chosen one, or new lines. */
    setStandard(): void {
      const { standard } = editor.state();
      const shape = models().find((thing) => thing.kind === 'shape');
      const line = models().find((thing) => thing.kind === 'line');
      const like = shape && { ...shape, look: lookSeen(editor.page(), shape) };
      editor.set({ standard: { shape: like ?? standard.shape, line: line ?? standard.line } });
    },
    hasStandard(): boolean {
      const { shape, line } = editor.state().standard;
      return shape !== undefined || line !== undefined;
    },
    /** New things look as they did at first. */
    clearStandard(): void {
      editor.set({ standard: {} });
    },
  };
}
