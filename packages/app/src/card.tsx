/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { PictureCard } from '@najimu/ui/preact';

import type { JSX } from '#jsx';

import s from './drawingList.module.css';

type CardProps = {
  name: string;
  /** As SVG. */
  picture: string | undefined;
  onOpen: () => void;
  /** The line below the name. */
  children?: JSX.Element | readonly JSX.Element[] | string | undefined;
};
/** A drawing in a list: pressing its picture or its name opens it. */
export function Card({ name, picture, onOpen, children }: CardProps) {
  return (
    <li className={s['card']}>
      <PictureCard
        title={name}
        ratio={8 / 5}
        onClick={onOpen}
        picture={
          <span className={s['picture']}>
            {picture === undefined ? null : (
              <img src={`data:image/svg+xml,${encodeURIComponent(picture)}`} alt="" />
            )}
          </span>
        }
      />
      <span className={s['about']}>{children}</span>
    </li>
  );
}
