/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createPresenter, type Presenter, type Screens, type Stage } from '@meguri-dev/core';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  ExpandIcon,
  LaptopIcon,
  PlayIcon,
} from '#icons';
import { useEffect, useRef, useState } from '#jsx';
import { Tool, ToolButton, VisuallyHidden } from '#najimu-ui';

import { cx } from './cx';
import { describe } from './describe';
import { presented, type Presented } from './presented';
import { openSpeakerView, type SpeakerView } from './speakerView';
import type { DiagramWords } from './words';

import bar from './diagram.module.css';
import s from './present.module.css';

/** So long the pointer rests before the buttons go, in milliseconds. */
const REST = 2500;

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
  const [speaker, setSpeaker] = useState<SpeakerView | undefined>(undefined);
  const [isBlocked, setIsBlocked] = useState(false);
  const came = presenter?.came() ?? 0;
  const canGo = presenter?.canStep(1) === true;
  const canGoBack = presenter?.canStep(-1) === true;
  useEffect(
    () => speaker?.show(at, { came, canGo, canGoBack }),
    [speaker, at, came, canGo, canGoBack],
  );
  // It goes with this window
  useEffect(() => () => speaker?.close(), [speaker]);
  const openSpeaker = (): void => {
    const made = openSpeakerView({
      diagram: began.diagram,
      formulas: began.formulas,
      words,
      lang: wholeRef.current?.closest<HTMLElement>('[lang]')?.lang ?? '',
      since: began.since,
      step: (by) => presenter?.step(by),
      onClose: () => setSpeaker(undefined),
    });
    setSpeaker(made);
    setIsBlocked(made === undefined);
  };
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
    // oxlint-disable-next-line react/forbid-elements -- Najimu has no dialog as large as the window yet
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
            disabled={!canGoBack}
            onClick={() => presenter?.step(-1)}
          />
          <span className={s['at']} role="status">
            {words.pageOf(at + 1, pages.length, pages[at]?.name ?? '')}
          </span>
          <ToolButton
            icon={<ChevronRightIcon />}
            label={words.nextPage}
            disabled={!canGo}
            onClick={() => presenter?.step(1)}
          />
          <ToolButton
            icon={<LaptopIcon />}
            label={words.speakerView}
            pressed={speaker !== undefined}
            onClick={() => (speaker === undefined ? openSpeaker() : speaker.close())}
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
        {isBlocked ? (
          <p className={s['blocked']} role="alert">
            {words.speakerBlocked}
          </p>
        ) : null}
        <VisuallyHidden status>
          {presenter === undefined || presenter.stage.editor.selection().length === 0
            ? ''
            : describe(presenter.stage, words)}
        </VisuallyHidden>
      </div>
    </dialog>
  );
}

type PresentButtonProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };
/** Shows the slides from the one that is open. There is none without slides: other pages are presented from the File menu. */
export function PresentButton({ stage, words, screens }: PresentButtonProps) {
  const [began, setBegan] = useState<Presented | undefined>(undefined);
  if (!stage.commands.hasSlides()) return null;
  return (
    <>
      <Tool
        className={bar['try']}
        aria-label={words.present}
        title={words.present}
        onClick={() => setBegan(presented(stage, screens))}
      >
        <PlayIcon />
        {words.presentShort}
      </Tool>
      {began === undefined ? null : (
        <PresentWindow began={began} words={words} onClose={() => setBegan(undefined)} />
      )}
    </>
  );
}
