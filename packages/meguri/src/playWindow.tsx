/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  createPlayer,
  scenariosOf,
  type Diagram,
  type Page,
  type Player,
  type Scenario,
  type Screens,
  type Stage,
} from '@meguri-dev/core';
import { isPlayable } from '@meguri-dev/core/internal';

import { ArrowLeftIcon, PlayIcon, ResetIcon } from '#icons';
import { useEffect, useId, useRef, useState } from '#jsx';
import { Button, Dialog, DialogActions, Muted, Select, ToolButton } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import type { DiagramWords } from './words';

import s from './play.module.css';

export type PlayProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };

/** What it began with: an edit of the app in between does not start it again. */
type Began = {
  diagram: Diagram;
  page: Page;
  scenarios: readonly Scenario[];
  screens: Screens | undefined;
  start: string | undefined;
  /** Whether the drawing is only read. */
  isFixed: boolean;
};
const beginning = ({ stage: { editor }, screens }: PlayProps): Began => ({
  diagram: editor.diagram(),
  page: editor.page(),
  scenarios: scenariosOf(editor.diagram(), editor.page()),
  screens,
  start: editor.selection()[0],
  isFixed: editor.state().fixed,
});

/** The screens one at a time, from the chosen one or the first. */
function Played({ began, words }: { began: Began; words: DiagramWords }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scenario, setScenario] = useState('');
  const [player, setPlayer] = useState<Player | undefined>(undefined);
  const [, setTimes] = useState(0);
  useEffect(() => {
    const host = ref.current;
    if (host === null) return undefined;
    const made = createPlayer(host, {
      diagram: began.diagram,
      page: began.page,
      screens: began.screens,
      start: began.start,
      scenario: scenario === '' ? undefined : scenario,
      onChange: () => setTimes((times: number) => times + 1),
    });
    setPlayer(made);
    return () => {
      made.destroy();
    };
  }, [began, scenario]);
  const { scenarios } = began;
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
          disabled={player?.canRestart() !== true}
          onClick={() => player?.restart()}
        />
        <span className={s['name']} role="status">
          {player?.now()?.name ?? ''}
        </span>
        {scenarios.length === 0 ? null : (
          <Select
            aria-label={words.playScenario}
            value={scenario}
            onChange={(event: FieldEvent) => {
              setScenario(valueOf(event));
              // The buttons of the last one go at once, not with the effect
              setPlayer(undefined);
            }}
          >
            <option value="">{words.playAll}</option>
            {scenarios.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </div>
      <div ref={ref} className={s['screen']} />
      <div className={s['moves']} role="group" aria-label={words.playMoves}>
        {beside.map((move) => (
          <Button key={`${move.line} ${move.to}`} onClick={() => player?.go(move)}>
            {move.label}
          </Button>
        ))}
        {player !== undefined && moves.length === 0 ? (
          <Muted>{began.isFixed ? words.playEnd : `${words.playEnd} ${words.playHint}`}</Muted>
        ) : null}
      </div>
    </div>
  );
}

/** A button that plays the drawing in a window. There is none on a page without screens, frames that lead on or scroll, and components that do something. */
export function PlayButton(props: PlayProps) {
  const { stage, words } = props;
  const id = useId();
  const [began, setBegan] = useState<Began | undefined>(undefined);
  const isOpen = began !== undefined;
  useEffect(() => {
    const window = document.querySelector(`#${CSS.escape(id)}`);
    if (isOpen && window instanceof HTMLDialogElement && !window.open) window.showModal();
  }, [id, isOpen]);
  const page = stage.editor.page();
  if (!isPlayable(stage.editor.diagram(), page)) return null;
  return (
    <>
      <ToolButton
        icon={<PlayIcon />}
        label={words.play}
        onClick={() => setBegan(beginning(props))}
      />
      <Dialog id={id} title={words.play} wide onClose={() => setBegan(undefined)}>
        {began === undefined ? null : <Played began={began} words={words} />}
        <DialogActions>
          <Button closes={id}>{words.playClose}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
