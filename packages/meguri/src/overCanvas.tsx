/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { useEffect, useRef } from '#jsx';

import { BareButton } from './bareView';
import { cx } from './cx';
import { LettersBar } from './lettersBar';
import { SearchBar } from './searchBar';
import type { DiagramWords } from './words';

import s from './diagram.module.css';

export type OverCanvasProps = {
  stage: Stage | undefined;
  hostRef: { current: HTMLElement | null };
  words: DiagramWords;
  /** How often the search was asked for: `0` while it is closed. */
  searches: number;
  onSearchClose: () => void;
  mapped: boolean;
};

/** What lies over the drawing: the buttons for a text, the search, and the small map. */
export function OverCanvas(props: OverCanvasProps) {
  const { stage, hostRef, words, searches, mapped } = props;
  const closeSearch = (): void => {
    props.onSearchClose();
    hostRef.current?.focus({ preventScroll: true });
  };
  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stage?.mapOn(mapRef.current ?? undefined);
  }, [stage, mapped]);
  const isTyping = stage?.editor.state().typing !== undefined;
  return (
    <div className={s['over-canvas']}>
      <BareButton stage={stage} hostRef={hostRef} words={words} />
      {isTyping ? <LettersBar stage={stage} words={words} /> : null}
      {searches > 0 && stage !== undefined ? (
        <SearchBar asked={searches} stage={stage} words={words} onClose={closeSearch} />
      ) : null}
      {/* For a mouse or a finger; the keyboard has the arrow keys and “Show everything” */}
      {mapped ? (
        <div ref={mapRef} className={cx('meguri-map', s['map'])} aria-hidden="true" />
      ) : null}
    </div>
  );
}
