/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  scenariosOf,
  type Diagram,
  type Page,
  type Scenario,
  type Screens,
  type Stage,
  type ThingId,
} from '@meguri-dev/core';
import { isPlayable, startsOn } from '@meguri-dev/core/internal';

import { PlayIcon } from '#icons';
import { useState } from '#jsx';
import { Dialog, Tool } from '#najimu-ui';

import { later } from './later';
import type { PlayedProps } from './played';
import type { DiagramWords } from './words';

import bar from './diagram.module.css';

export type PlayProps = { stage: Stage; words: DiagramWords; screens: Screens | undefined };

/** What it began with: an edit of the app in between does not start it again. */
export type Began = {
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

const Played = later<PlayedProps>(async () => {
  const loaded = await import('./played');
  return { View: loaded.Played };
});

/** A button that plays the drawing in a window. There is none on a page without screens, frames that lead on or scroll, and components that do something. */
/** `isBrief` leaves out the word on it. */
export function PlayButton({ isBrief, ...props }: PlayProps & { isBrief: boolean }) {
  const { stage, words } = props;
  const [began, setBegan] = useState<Began | undefined>(undefined);
  const close = (): void => setBegan(undefined);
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
        {isBrief ? null : words.playShort}
      </Tool>
      {/* All of the browser's window: on a phone nothing less shows a screen in its own size */}
      {began === undefined ? null : (
        <Dialog open fullscreen title={words.play} onClose={close}>
          <Played began={began} words={words} onClose={close} />
        </Dialog>
      )}
    </>
  );
}
