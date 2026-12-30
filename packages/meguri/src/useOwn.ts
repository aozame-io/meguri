import type { OwnShape } from '@meguri-dev/core';

import { useState } from '#jsx';

import type { DiagramEditorProps } from './diagramEditorProps';

type Own = readonly OwnShape[];
/** The shapes of the reader's own, whether the app keeps them or the editor does. */
export function useOwn(props: DiagramEditorProps): readonly [Own, (shapes: Own) => void] {
  const [kept, setKept] = useState<Own>(props.defaultOwnShapes ?? []);
  return [
    props.ownShapes ?? kept,
    (shapes) => {
      setKept(shapes);
      props.onOwnShapesChange?.(shapes);
    },
  ];
}
