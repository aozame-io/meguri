/** All that can be done on a screen: the moves that begin there, what its shapes do by themselves, and their links. */
import type { Scene } from '../draw/scene';
import { addressOf } from '../file/address';
import { plain } from '../model';
import type { Trigger } from '../trigger';
import { nameOf, type Move, type Prototype } from './moves';

export type Doing = {
  /** Another one for each, and the same as long as it is there. */
  readonly key: string;
  readonly label: string;
  /** The id of the shape that it begins at: the screen itself, or one that stands on it. */
  readonly at: string;
  /** What begins it. `undefined` for a press. */
  readonly trigger: Trigger | undefined;
  readonly does: { readonly go: Move } | { readonly back: true } | { readonly visit: string };
};

/** A sign that every reader knows, for a button without a text. */
const BACK = '←';

export function doingsOf(scene: Scene, prototype: Prototype, screen: string): readonly Doing[] {
  const moves = prototype.from(screen);
  // A line that begins with a press goes before the link
  const pressed = new Set(moves.flatMap(({ at, trigger }) => (trigger === undefined ? [at] : [])));
  const own = [screen, ...prototype.inside(screen)].flatMap((at): Doing[] => {
    const shape = scene.placed.get(at)?.shape;
    if (shape === undefined) return [];
    const said = plain(shape.text).trim() || shape.name;
    const deeds = (shape.deeds ?? []).map(({ trigger }, i): Doing => ({
      key: `deed ${at} ${String(i)}`,
      label: said ?? BACK,
      at,
      trigger,
      does: { back: true },
    }));
    const address = pressed.has(at) ? undefined : addressOf(shape.link);
    if (address === undefined) return deeds;
    const link: Doing = {
      key: `link ${at}`,
      label: said ?? address,
      at,
      trigger: undefined,
      does: { visit: address },
    };
    deeds.push(link);
    return deeds;
  });
  return [
    ...own,
    ...moves.map((move): Doing => ({
      key: `move ${move.line} ${move.to}`,
      label: move.label || nameOf(scene, move.to),
      at: move.at,
      trigger: move.trigger,
      does: { go: move },
    })),
  ];
}
