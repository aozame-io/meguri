/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { createPlayer, type Player, type Screens, type Stage, type Thing } from '@meguri-dev/core';
import { screenOf } from '@meguri-dev/core/internal';

import { ArrowLeftIcon, PlayIcon, ResetIcon } from '#icons';
import { useEffect, useId, useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, Muted, ToolButton } from '#soroe-ui';

import type { DiagramWords } from './words';

import s from './play.module.css';

export type PlayProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };

const hasScreen = (thing: Thing): boolean =>
  thing.kind === 'shape' && screenOf(thing) !== undefined;

/** The screens one at a time, from the chosen one or the first. */
function Played({ stage, words, screens }: PlayProps) {
  const ref = useRef<HTMLDivElement>(null);
  // What it began with: an edit of the app in between does not start it again
  const beganRef = useRef({
    page: stage.editor.page(),
    screens,
    start: stage.editor.selection()[0],
  });
  const [player, setPlayer] = useState<Player | undefined>(undefined);
  const [, setTimes] = useState(0);
  useEffect(() => {
    const host = ref.current;
    if (host === null) return undefined;
    const made = createPlayer(host, {
      ...beganRef.current,
      onChange: () => setTimes((times: number) => times + 1),
    });
    setPlayer(made);
    return () => {
      made.destroy();
    };
  }, []);
  const moves = player?.moves() ?? [];
  // The others are places on the screen itself
  const beside = moves.filter(({ place }) => place === undefined);
  return (
    <div className={s['play']}>
      <div className={s['head']}>
        <ToolButton
          icon={<ArrowLeftIcon />}
          label={words.playBack}
          disabled={player?.canGoBack() !== true}
          onClick={() => player?.back()}
        />
        <ToolButton
          icon={<ResetIcon />}
          label={words.playRestart}
          disabled={player?.canGoBack() !== true}
          onClick={() => player?.restart()}
        />
        <span className={s['name']} role="status">
          {player?.now()?.name ?? ''}
        </span>
      </div>
      <div ref={ref} className={s['screen']} />
      <div className={s['moves']} role="group" aria-label={words.playMoves}>
        {beside.map((move) => (
          <Button key={`${move.line} ${move.to}`} onClick={() => player?.go(move)}>
            {move.label}
          </Button>
        ))}
        {player !== undefined && moves.length === 0 ? <Muted>{words.playEnd}</Muted> : null}
      </div>
    </div>
  );
}

/** A button that plays the drawing in a window. There is none on a page without screens of an app. */
export function PlayButton(props: PlayProps) {
  const { stage, words } = props;
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    const window = document.querySelector(`#${CSS.escape(id)}`);
    if (isOpen && window instanceof HTMLDialogElement && !window.open) window.showModal();
  }, [id, isOpen]);
  if (!stage.editor.page().things.some(hasScreen)) return null;
  return (
    <>
      <ToolButton icon={<PlayIcon />} label={words.play} onClick={() => setIsOpen(true)} />
      <Dialog id={id} title={words.play} wide onClose={() => setIsOpen(false)}>
        {isOpen ? <Played {...props} /> : null}
        <DialogActions>
          <Button closes={id}>{words.playClose}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
