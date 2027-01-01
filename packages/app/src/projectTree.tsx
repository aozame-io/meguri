/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { treeOf, type Item, type Trace } from '@meguri-dev/project';
import { drawSvg, readDiagram } from 'meguri/preact';

import { useEffect, useState } from '#jsx';

import { spotsOf, type Spot } from './projectChart';
import type { OpeningProps } from './projectItem';

import s from './project.module.css';

const px = (size: number): string => `${String(size)}px`;
type Drawn = {
  readonly picture: string;
  readonly boxes: readonly { readonly spot: Spot; readonly item: Item }[];
};
/** A requirement with its designs and its tests as a tree. A press on a box opens where it is written. */
export function Tree({ project, trace, words, onOpen }: OpeningProps & { trace: Trace }) {
  const [drawn, setDrawn] = useState<Drawn | undefined>(undefined);
  const { text, items } = treeOf(project, trace, words);
  useEffect(() => {
    let isLate = false;
    const draw = async (): Promise<void> => {
      const diagram = await readDiagram(text, { name: 'tree.mmd' });
      const picture = drawSvg(diagram, { fonts: false });
      const boxes = spotsOf(diagram, picture).flatMap((spot) => {
        const item = items.get(spot.key);
        return item === undefined ? [] : [{ spot, item }];
      });
      if (!isLate) setDrawn({ picture, boxes });
    };
    void draw();
    return () => {
      isLate = true;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- `items` are new each time; they are others only when the project is
  }, [text, project]);
  const { id, title } = trace.requirement;
  if (drawn === undefined) return null;
  return (
    <div className={s['paper']} role="group" aria-label={`${id} ${title}`}>
      <div
        aria-hidden="true"
        // oxlint-disable-next-line react/no-danger -- made by drawSvg, which escapes all that comes from the file
        dangerouslySetInnerHTML={{ __html: drawn.picture }}
      />
      {drawn.boxes.map(({ spot, item }) => (
        // oxlint-disable-next-line react/forbid-elements -- it lies unseen over the box of the drawing, and is as large
        <button
          key={spot.key}
          type="button"
          className={s['bar']}
          data-fixed="true"
          aria-label={`${item.id} ${item.title}`}
          title={item.title}
          style={{
            left: px(spot.x),
            top: px(spot.y),
            width: px(spot.width),
            height: px(spot.height),
          }}
          onClick={onOpen(item)}
        />
      ))}
    </div>
  );
}
