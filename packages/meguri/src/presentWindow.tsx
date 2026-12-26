/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  createPresenter,
  type Diagram,
  type Formulas,
  type Presenter,
  type Screens,
  type Stage,
} from '@meguri-dev/core';

import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ExpandIcon } from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { ToolButton } from '#najimu-ui';

import { cx } from './cx';
import { describe } from './describe';
import type { DiagramWords } from './words';

import s from './present.module.css';

/** So long the pointer rests before the buttons go, in milliseconds. */
const REST = 2500;

/** What it began with: an edit of the app in between does not start it again. */
export type Presented = {
  diagram: Diagram;
  page: string;
  screens: Screens | undefined;
  formulas: Formulas | undefined;
  whitePaper: boolean;
  paints: Stage['paints'];
};
export type PresentWindowProps = { began: Presented; words: DiagramWords; onClose: () => void };

/** The pages one at a time over all of the window, or of the screen. */
export function PresentWindow({ began, words, onClose }: PresentWindowProps) {
  const windowRef = useRef<HTMLDialogElement>(null);
  const wholeRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [presenter, setPresenter] = useState<Presenter | undefined>(undefined);
  const [, setTimes] = useState(0);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const [window, whole, host] = [windowRef.current, wholeRef.current, hostRef.current];
    if (window === null || whole === null || host === null) return undefined;
    if (!window.open) window.showModal();
    const made = createPresenter(host, {
      ...began,
      whole,
      onChange: () => setTimes((times: number) => times + 1),
    });
    setPresenter(made);
    host.focus();
    return () => {
      made.destroy();
    };
  }, [began]);
  const { pages } = began.diagram;
  const at = presenter?.at() ?? 0;
  const isSlide = pages[at]?.slide !== undefined;
  // Over a slide the buttons come with the pointer, and go when it rests
  useEffect(() => {
    const whole = wholeRef.current;
    if (whole === null || !isSlide) return undefined;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const stir = (): void => {
      clearTimeout(rest);
      setIdle(false);
      rest = setTimeout(() => setIdle(true), REST);
    };
    stir();
    whole.addEventListener('pointermove', stir);
    return () => {
      clearTimeout(rest);
      whole.removeEventListener('pointermove', stir);
    };
  }, [isSlide]);
  const toggleFull = async (): Promise<void> => {
    try {
      await (document.fullscreenElement === null
        ? wholeRef.current?.requestFullscreen()
        : document.exitFullscreen());
    } catch {
      // The browser said no: it still fills the window
    }
  };
  return (
    <dialog ref={windowRef} className={s['window']} aria-label={words.present} onClose={onClose}>
      {/* No dialog may fill the screen, but what is in one may */}
      <div
        ref={wholeRef}
        className={cx(s['whole'], isSlide && s['is-slide'], isSlide && idle && s['is-idle'])}
      >
        {/* The drawing is put in here by the presenter of @meguri-dev/core: nothing is drawn inside */}
        <div
          ref={hostRef}
          className="meguri-canvas"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the drawing takes the keyboard: the arrow keys turn the pages, and Enter follows a link
          tabIndex={0}
          role="application"
          aria-label={words.canvas}
        />
        <div className={s['bar']} role="group" aria-label={words.pages}>
          <ToolButton
            icon={<ChevronLeftIcon />}
            label={words.previousPage}
            disabled={at <= 0}
            onClick={() => presenter?.step(-1)}
          />
          <span className={s['at']} role="status">
            {words.pageOf(at + 1, pages.length, pages[at]?.name ?? '')}
          </span>
          <ToolButton
            icon={<ChevronRightIcon />}
            label={words.nextPage}
            disabled={at >= pages.length - 1}
            onClick={() => presenter?.step(1)}
          />
          {typeof document !== 'undefined' && document.fullscreenEnabled ? (
            <ToolButton
              icon={<ExpandIcon />}
              label={words.fullScreen}
              onClick={() => {
                void toggleFull();
              }}
            />
          ) : null}
          <ToolButton
            icon={<CloseIcon />}
            label={words.presentClose}
            onClick={() => windowRef.current?.close()}
          />
        </div>
        <div className={s['said']} role="status">
          {presenter === undefined || presenter.stage.editor.selection().length === 0
            ? ''
            : describe(presenter.stage, words)}
        </div>
      </div>
    </dialog>
  );
}
