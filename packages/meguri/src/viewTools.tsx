/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage, Thing } from '@meguri-dev/core';
import { hasJoins } from '@meguri-dev/core/internal';

import {
  ClockIcon,
  EllipsisIcon,
  ExpandIcon,
  MapIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '#icons';
import { Menu, MenuItem, MenuSeparator, Tool, ToolButton } from '#najimu-ui';

import type { DiagramBarProps } from './diagramBar';
import { ExploreButton } from './exploreWindow';
import { HandItems } from './handTools';
import { percentOf } from './percent';
import { PlayButton } from './playWindow';
import { PresentButton } from './presentButton';
import { useFollowed } from './turns';

import s from './diagram.module.css';

const scaleOf = ({ editor }: Stage): number => editor.state().view.scale;
/** How large the drawing is seen. It follows the wheel by itself: nothing else in the panels changes with that. */
function ScaleTool({ stage, words, locale }: Pick<DiagramBarProps, 'stage' | 'words' | 'locale'>) {
  const scale = useFollowed(stage, scaleOf) ?? 1;
  return (
    <Tool className={s['scale']} title={words.actualSize} onClick={() => stage?.commands.zoomTo(1)}>
      {percentOf(scale, locale)}
    </Tool>
  );
}

const hasFlow = (thing: Thing): boolean => thing.kind === 'line' && thing.flow !== undefined;

/** How much of the drawing is seen, and other ways to look at it. `short` leaves out what `MoreTools` has. */
export function ViewTools(props: DiagramBarProps & { short: boolean; explored?: number }) {
  const { stage, words, locale, short } = props;
  const editor = stage?.editor;
  const commands = stage?.commands;
  const state = editor?.state();
  const isNarrow = props.panels.narrow && !props.readOnly;
  return (
    <span className={s['zoom']}>
      {short ? null : (
        <>
          <ToolButton
            icon={<ZoomOutIcon />}
            label={words.zoomOut}
            onClick={() => commands?.zoomBy(-1)}
          />
          <ScaleTool stage={stage} words={words} locale={locale} />
          <ToolButton
            icon={<ZoomInIcon />}
            label={words.zoomIn}
            onClick={() => commands?.zoomBy(1)}
          />
        </>
      )}
      {short && props.panels.narrow ? null : (
        <ToolButton icon={<ExpandIcon />} label={words.fit} onClick={() => commands?.fit()} />
      )}
      {short || !(props.readOnly || props.map) ? null : (
        <ToolButton
          icon={<MapIcon />}
          label={words.map}
          pressed={props.map}
          onClick={props.onMap}
        />
      )}
      {editor?.page().things.some(hasFlow) === true ? (
        <ToolButton
          icon={state?.still === true ? <PlayIcon /> : <PauseIcon />}
          label={state?.still === true ? words.flowOn : words.flowOff}
          onClick={() => editor.set({ still: state?.still !== true })}
        />
      ) : null}
      {editor === undefined || editor.state().fixed || commands?.moving().length === 0 ? null : (
        <ToolButton
          icon={<ClockIcon />}
          label={words.timeline}
          pressed={state?.time !== undefined}
          onClick={() => commands?.showTime(state?.time === undefined ? 0 : undefined)}
        />
      )}
      {short ? null : (
        <ToolButton icon={<SearchIcon />} label={words.search} onClick={props.onSearch} />
      )}
      {stage === undefined ? null : (
        <>
          <ExploreButton
            stage={stage}
            words={words}
            screens={props.screens}
            asked={props.explored}
          />
          <PlayButton stage={stage} words={words} screens={props.screens} isBrief={isNarrow} />
          <PresentButton stage={stage} words={words} screens={props.screens} isBrief={isNarrow} />
        </>
      )}
    </span>
  );
}

/** The tools that few need, and with little room (`short`) those that have none beside the others. Two fingers zoom on a phone, but a keyboard cannot. */
export function MoreTools(props: DiagramBarProps & { short: boolean; onExplore: () => void }) {
  const { stage, words } = props;
  const commands = stage?.commands;
  return (
    <Menu label={words.moreTools} icon={<EllipsisIcon />}>
      {/* Where there is room they lie over the drawing */}
      {props.isLimited || !props.panels.narrow ? null : (
        <>
          <MenuItem
            title={words.freehand}
            onClick={() => stage?.editor.set({ tool: 'freehand' })}
          />
          <MenuItem title={words.pen} onClick={() => stage?.editor.set({ tool: 'pen' })} />
          <HandItems stage={stage} words={words} />
          <MenuSeparator />
        </>
      )}
      {props.panels.narrow ? (
        <>
          <MenuItem title={words.line} onClick={() => stage?.editor.set({ tool: 'line' })} />
          <MenuItem
            title={words.redo}
            disabled={stage?.editor.canRedo() !== true}
            onClick={() => stage?.editor.redo()}
          />
          <MenuItem title={words.fit} onClick={() => commands?.fit()} />
          <MenuSeparator />
        </>
      ) : null}
      <MenuItem title={words.findAction} onClick={props.onFind} />
      {props.short ? <MenuItem title={words.search} onClick={props.onSearch} /> : null}
      <MenuItem title={words.map} onClick={props.onMap} />
      {stage !== undefined && hasJoins(stage.editor.page()) ? (
        <MenuItem title={words.explore} onClick={props.onExplore} />
      ) : null}
      <MenuItem title={words.inspect} onClick={() => props.toggle('inspect')} />
      {props.short ? (
        <>
          <MenuSeparator />
          <MenuItem title={words.zoomIn} onClick={() => commands?.zoomBy(1)} />
          <MenuItem title={words.zoomOut} onClick={() => commands?.zoomBy(-1)} />
          <MenuItem title={words.actualSize} onClick={() => commands?.zoomTo(1)} />
        </>
      ) : null}
    </Menu>
  );
}
