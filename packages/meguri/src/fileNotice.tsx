/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Notice } from '#najimu-ui';

import type { Said } from './useFiles';
import type { DiagramWords } from './words';

type FileNoticeProps = { said: Said | undefined; words: DiagramWords; onClose: () => void };
/** What went wrong with a file, or how much of one is made that takes a while. */
export function FileNotice({ said, words, onClose }: FileNoticeProps) {
  if (said === undefined) return null;
  if (typeof said === 'number') return <Notice>{words.makingVideo(Math.round(said * 100))}</Notice>;
  return (
    <Notice tone="danger" alert onClose={onClose}>
      {words[said]}
    </Notice>
  );
}
