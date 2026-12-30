/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Thing } from '@meguri-dev/core';

import { PictureCard } from '#najimu-ui';

import type { Read } from './keptDrawing';

import s from './templates.module.css';

/** Puts a drawing on the page, and closes the window. */
export type Insert = (things: readonly Thing[]) => void;

type CardProps = { name: string; read: Read; onPick: () => void };
/** One of the drawings to begin with. */
export function Card({ name, read, onPick }: CardProps) {
  return (
    <li>
      <PictureCard
        size="s"
        className={s['card']}
        title={name}
        ratio={4 / 3}
        disabled={read.things.length === 0}
        onClick={onPick}
        picture={
          <span className={s['picture']}>
            {read.picture === '' ? null : <img src={read.picture} alt="" draggable={false} />}
          </span>
        }
      />
    </li>
  );
}
