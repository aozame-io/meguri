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
  ThingId,
  sure,
} from '@meguri-dev/core';
import { isPlayable, startsOn } from '@meguri-dev/core/internal';

import { ArrowLeftIcon, CloseIcon, PlayIcon, ResetIcon } from '#icons';
import { useEffect, useLayoutEffect, useRef, useState } from '#jsx';
import { Button, Muted, Select, Tool, ToolButton } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import type { DiagramWords } from './words';

import bar from './diagram.module.css';
import s from './play.module.css';

export type PlayProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };

/** What it began with: an edit of the app in between does not start it again. */
type Began = {
  diagram: Diagram;
  page: Page;
  scenarios: readonly Scenario[];
  screens: Screens | undefined;
  start: ThingId | undefined;
  /** Those that a reader can begin with. */
  starts: ReturnType<typeof startsOn>;
  /** Whether the drawing is only read. */
  isFixed: boolean;
};
const beginning = ({ stage: { editor }, screens }: PlayProps): Began => ({
  diagram: editor.diagram(),
  page: editor.page(),
  scenarios: scenariosOf(editor.diagram(), editor.page()),
  screens,
  start: editor.selection()[0],
  starts: startsOn(editor.scene()),
  isFixed: editor.state().fixed,
});

type ListProps = {
  label: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
};
function List({ label, value, options, onChange }: ListProps) {
  return (
    <Select
      className={s['list']}
      aria-label={label}
      value={value}
      onChange={(event: FieldEvent) => onChange(valueOf(event))}
    >
      {options.map(([one, name]) => (
        <option key={one} value={one}>
          {name}
        </option>
      ))}
    </Select>
  );
}
const DEVICES = ['none', 'phone', 'tablet', 'computer'] as const;
type Device = (typeof DEVICES)[number];

type PlayedProps = { began: Began; words: DiagramWords; onClose: () => void };
/** The screens one at a time, from the chosen one or the first. */
function Played({ began, words, onClose }: PlayedProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scenarios, starts } = began;
  const [scenario, setScenario] = useState('');
  const isStart = starts.some(({ id }) => id === began.start);
  const isOwn = began.start !== undefined && !isStart;
  const [start, setStart] = useState((isStart ? began.start : isOwn ? '' : starts[0]?.id) ?? '');
  const [device, setDevice] = useState<Device>('none');
  const deviceRef = useRef(device);
  useLayoutEffect(() => {
    deviceRef.current = device;
  }, [device]);
  const [player, setPlayer] = useState<Player | undefined>(undefined);
  const [, setTimes] = useState(0);
  useEffect(() => {
    const host = ref.current;
    if (host === null) return undefined;
    const made = createPlayer(host, {
      diagram: began.diagram,
      page: began.page,
      screens: began.screens,
      start: start === '' ? began.start : sure(ThingId, start),
      scenario: scenario === '' ? undefined : scenario,
      fills: () => deviceRef.current !== 'none',
      onChange: () => setTimes((times: number) => times + 1),
    });
    setPlayer(made);
    return () => {
      made.destroy();
    };
  }, [began, scenario, start]);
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
        {starts.length + Number(isOwn) < 2 ? null : (
          <List
            label={words.playFrom}
            value={start}
            options={[
              ...(isOwn ? [['', words.playChosen] as const] : []),
              ...starts.map(({ id, name }) => [id, name] as const),
            ]}
            onChange={(next) => {
              setStart(next);
              // The buttons of the last one go at once, not with the effect
              setPlayer(undefined);
            }}
          />
        )}
        {scenarios.length === 0 ? null : (
          <List
            label={words.playScenario}
            value={scenario}
            options={[
              ['', words.playAll],
              ...scenarios.map(({ id, label }) => [id, label] as const),
            ]}
            onChange={(next) => {
              setScenario(next);
              setPlayer(undefined);
            }}
          />
        )}
        <List
          label={words.playOn}
          value={device}
          options={DEVICES.map((one) => [one, words.playDevices[one]] as const)}
          onChange={(next) => setDevice(DEVICES.find((one) => one === next) ?? 'none')}
        />
        <ToolButton icon={<CloseIcon />} label={words.playClose} onClick={onClose} />
      </div>
      <div className={s['screen']} data-device={device}>
        <div ref={ref} className={s['device']} />
      </div>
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
  const ref = useRef<HTMLDialogElement>(null);
  const [began, setBegan] = useState<Began | undefined>(undefined);
  const isOpen = began !== undefined;
  useEffect(() => {
    if (isOpen) ref.current?.showModal();
  }, [isOpen]);
  const page = stage.editor.page();
  if (!isPlayable(stage.editor.diagram(), page)) return null;
  return (
    <>
      <Tool
        className={bar['try']}
        aria-label={words.play}
        title={words.play}
        onClick={() => setBegan(beginning(props))}
      >
        <PlayIcon />
        {words.playShort}
      </Tool>
      {/* All of the browser's window: on a phone nothing less shows a screen in its own size */}
      {began === undefined ? null : (
        // oxlint-disable-next-line react/forbid-elements -- Najimu has no dialog as large as the window yet
        <dialog
          ref={ref}
          className={s['window']}
          aria-label={words.play}
          onClose={() => setBegan(undefined)}
        >
          <Played began={began} words={words} onClose={() => ref.current?.close()} />
        </dialog>
      )}
    </>
  );
}
