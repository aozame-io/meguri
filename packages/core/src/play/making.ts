/** Makes the element of a screen that comes, with what darkens the one behind it. */
import { createLayer, type LayerTools } from './layer';
import type { Shown, Step } from './placing';

type MakingTools = LayerTools & {
  /** The pointer is somewhere on it, or on it no more. */
  readonly point: (event: PointerEvent) => void;
  readonly leave: () => void;
  readonly back: () => void;
};
export const making =
  (page: Document, { point, leave, back, ...tools }: MakingTools) =>
  (step: Step): Shown => {
    const layer = createLayer(page, step.id, tools);
    layer.frame.addEventListener('pointermove', point);
    // A real screen may keep the moves for itself
    layer.frame.addEventListener('pointerover', point);
    layer.frame.addEventListener('pointerleave', leave);
    if (step.by?.as !== 'over') return { ...layer, step };
    const shade = page.createElement('div');
    shade.className = 'meguri-play-shade';
    const { shade: color = '' } = step.by;
    shade.style.background = color === 'none' ? 'transparent' : color;
    // As beside a menu; the window has a button for it too
    if (step.by.keeps !== true) shade.addEventListener('click', back);
    return { ...layer, step, shade };
  };
