/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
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
      {/* oxlint-disable-next-line react/forbid-elements -- Najimu has no row or card with a picture to press yet */}
      <button type="button" className={s['open']} onClick={onOpen}>
        <span className={s['picture']}>
          {picture === undefined ? null : (
            <img src={`data:image/svg+xml,${encodeURIComponent(picture)}`} alt="" />
          )}
        </span>
        <span className={s['name']}>{name}</span>
      </button>
      <span className={s['about']}>{children}</span>
    </li>
  );
}
