/** The signs at the title of the containers of a drawing that fold them and open them again. */
import { add, middle, turned } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { isLocked, textBox } from '../shapes/place';
import { grip } from './grips';
import { branchOf, isLeftOf, mindsOn } from './minds';
import type { OverlayOptions } from './overlay';

/** How far the middle of the sign is from the corner of the container, in pixels. */
const IN = 11;
/** How far beside a folded branch. */
const BESIDE = 11;

/** Where more comes from a branch of a mind map that is folded away: how many, and a press shows them. */
function branchSigns({ scene, view, touch }: OverlayOptions): Mark[] {
  return mindsOn(scene.page).flatMap((mind) =>
    mind.all.flatMap((shape) => {
      const placed = scene.placed.get(shape.id);
      if (!shape.collapsed || shape.hidden || placed === undefined) return [];
      const { box } = placed;
      const isLeft = isLeftOf(mind.root, shape);
      const edge = toScreen(view, { x: box.x + (isLeft ? 0 : box.width), y: middle(box).y });
      const at = add(edge, { x: isLeft ? -BESIDE : BESIDE, y: 0 });
      const count = String(branchOf(mind, shape.id).length - 1);
      return [
        grip(
          at,
          { 'data-fold': shape.id, 'data-branch': '' },
          touch,
          mark('g', {}, [
            mark('circle', { cx: at.x, cy: at.y, r: 9, 'data-part': 'fold' }),
            mark('text', { x: at.x, y: at.y + 3.5, 'text-anchor': 'middle', 'font-size': 10 }, [
              count,
            ]),
          ]),
        ),
      ];
    }),
  );
}

export function foldSigns(options: OverlayOptions): Mark[] {
  const { scene, view, touch, only } = options;
  const signs = only === undefined ? branchSigns(options) : [];
  return [...signs, ...containerSigns({ scene, view, touch, only })];
}
type Signs = Pick<OverlayOptions, 'scene' | 'view' | 'touch' | 'only'>;
function containerSigns({ scene, view, touch, only }: Signs): Mark[] {
  return scene.order.flatMap((shape) => {
    if (shape.kind !== 'shape' || !shape.container || !shape.foldable) return [];
    // There a table is only opened again that a file has closed
    if (only === 'places' || (only !== undefined && !shape.collapsed)) return [];
    const { id } = shape;
    const placed = scene.placed.get(id);
    if (placed === undefined || isLocked(scene.family, shape)) return [];
    const { box, rotation } = placed;
    const title = textBox(placed);
    const room = Math.min(title.width, title.height) * view.scale;
    // Far away there is no room for it, and the panel folds as well
    if (room < 14) return [];
    const by = Math.min(IN, room / 2) / view.scale;
    const at = toScreen(view, turned(add(box, { x: by, y: by }), middle(box), rotation));
    const [x, y] = [at.x.toFixed(1), at.y.toFixed(1)];
    const isOpen = !shape.collapsed;
    return [
      grip(
        at,
        { 'data-fold': id, 'data-open': isOpen ? '' : undefined },
        touch,
        mark('path', {
          d: `M-5 -5 H5 V5 H-5 Z M-2.5 0 H2.5${isOpen ? '' : ' M0 -2.5 V2.5'}`,
          'data-part': 'fold',
          transform: `translate(${x} ${y})`,
        }),
      ),
    ];
  });
}
