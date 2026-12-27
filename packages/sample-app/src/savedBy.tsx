/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Muted } from '@najimu/ui/preact';

import type { Row } from './store';
import { say } from './words';

export function SavedBy({ row }: { row: Row | undefined }) {
  const by = row?.by;
  return by === undefined ? null : (
    <Muted>{say(`Last saved by ${by}`, `最後に保存した人：${by}`)}</Muted>
  );
}
