/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { useEffect, useRef } from '#jsx';

import { cx } from './cx';
import { LettersBar } from './lettersBar';
import { SearchBar } from './searchBar';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type OverCanvasProps = {
  stage: Stage | undefined;
  words: DiagramWords;
  /** How often the search was asked for: `0` while it is closed. */
  searches: number;
  onSearchClose: () => void;
  mapped: boolean;
};

/** What lies over the drawing: the buttons for a text, the search, and the small map. */
export function OverCanvas({ stage, words, searches, onSearchClose, mapped }: OverCanvasProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stage?.mapOn(mapRef.current ?? undefined);
  }, [stage, mapped]);
  const isTyping = stage?.editor.state().typing !== undefined;
  return (
    <div className={s['over-canvas']}>
      {isTyping && words.offers?.only === undefined ? (
        <LettersBar stage={stage} words={words} />
      ) : null}
      {searches > 0 && stage !== undefined ? (
        <SearchBar asked={searches} stage={stage} words={words} onClose={onSearchClose} />
      ) : null}
      {/* For a mouse or a finger; the keyboard has the arrow keys and “Show everything” */}
      {mapped ? (
        <div ref={mapRef} className={cx('meguri-map', s['map'])} aria-hidden="true" />
      ) : null}
    </div>
  );
}
