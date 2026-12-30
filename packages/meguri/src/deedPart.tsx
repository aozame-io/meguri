/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  type Commands,
  type Deed,
  type Shape,
  type Styles,
  type Worth,
  ThingId,
  sure,
} from '@meguri-dev/core';
import { DEEDS, isOnScreen, isWholeScreen, isPlayable, patched } from '@meguri-dev/core/internal';
import { filmsFrom, leadsTo, leadTo, screensFrom, valuedIn, worthOf } from '@meguri-dev/core/later';

import { PlusIcon, TrashIcon } from '#icons';
import { Choice, Heading, Muted, ToolButton } from '#najimu-ui';

import { CheckRows, WorthRow } from './checkRows';
import { ChooseRow, NumberRow } from './fields';
import { FilmRows, type Films } from './filmRows';
import type { SomeProps } from './formatParts';
import { TermRow } from './termRow';
import { TriggerRows } from './triggerRows';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type Kind = Deed['does'];
/** As much as a length can be. */
const MOST = 100_000;

/** What a kind begins with; nothing where the drawing has no style for it. */
function deedFor(styles: Styles, does: Kind, films: Films, before?: string): Deed | undefined {
  const { lengths = [], switches = [], modes = [] } = styles;
  if (does === 'back') return { does };
  if (does === 'film') return films.length === 0 ? undefined : { does, how: 'playOrPause' };
  if (does === 'mode') {
    const mode = modes.find(({ id }) => id !== styles.mode)?.id;
    return modes.length === 0 ? undefined : { does, mode };
  }
  const all =
    does === 'set' || does === 'work' ? valuedIn(styles) : does === 'add' ? lengths : switches;
  const style = (all.find(({ id }) => id === before) ?? all[0])?.id;
  if (style === undefined) return undefined;
  if (does === 'turn') return { does, style };
  if (does === 'add') return { does, style, by: 1 };
  const to = worthOf(styles, style);
  if (does === 'work') {
    const own = `{${encodeURIComponent(style)}}`;
    return { does, style, term: typeof to === 'number' ? `${own} + 1` : own };
  }
  return to === undefined ? undefined : { does, style, to };
}

const kindOf = (worth: Worth | undefined): 'string' | 'number' | 'boolean' =>
  typeof worth === 'number' ? 'number' : typeof worth === 'boolean' ? 'boolean' : 'string';

type DeedProps = {
  deed: Deed;
  styles: Styles;
  /** The videos on the same screen. */
  films: Films;
  words: DiagramWords;
  /** What begins it, and when, stays. */
  set: (deed: Deed, group?: string) => void;
  onRemove: () => void;
  /** The name of the button for that. */
  removes: string;
};
/** What a deed does, and to which style. */
function DoesRows({ deed, styles, films, words, set, onRemove, removes }: DeedProps) {
  const kinds = DEEDS.filter(
    (does) => does === deed.does || deedFor(styles, does, films) !== undefined,
  ).map((does) => [does, words.deeds[does]] as const);
  const { modes = [], lengths = [], switches = [] } = styles;
  const isAny = deed.does === 'set' || deed.does === 'work';
  const all = isAny ? valuedIn(styles) : deed.does === 'add' ? lengths : switches;
  const value = 'style' in deed ? all.find(({ id }) => id === deed.style)?.id : undefined;
  return (
    <>
      <div className={s['layer']}>
        <ChooseRow
          label={words.deed}
          value={deed.does}
          options={kinds}
          onChange={(does) => {
            const next = deedFor(styles, does, films, 'style' in deed ? deed.style : undefined);
            if (next !== undefined) set(next);
          }}
        />
        <ToolButton icon={<TrashIcon />} label={removes} onClick={onRemove} />
      </div>
      {deed.does === 'film' ? <FilmRows deed={deed} films={films} words={words} set={set} /> : null}
      {deed.does === 'mode' ? (
        <ChooseRow
          label={words.mode}
          value={modes.find(({ id }) => id === deed.mode)?.id ?? ''}
          options={[['', words.noMode], ...modes.map(({ id, name }) => [id, name] as const)]}
          onChange={(mode) => set({ does: 'mode', mode: mode === '' ? undefined : mode })}
        />
      ) : null}
      {'style' in deed ? (
        <ChooseRow
          label={words.deedStyle}
          value={value ?? ''}
          options={[
            // The one that it had may be gone
            ...(value === undefined ? [['', words.noStyle] as const] : []),
            ...all.map(({ id, name }) => [id, name] as const),
          ]}
          onChange={(style) => {
            const next = deedFor(styles, deed.does, films, style);
            if (next !== undefined && style !== '') set(next);
          }}
        />
      ) : null}
      {deed.does === 'add' ? (
        <NumberRow
          label={words.deedBy}
          value={deed.by}
          min={-MOST}
          max={MOST}
          onChange={(by) => set({ ...deed, by }, 'deed by')}
        />
      ) : null}
      {deed.does === 'work' && value !== undefined ? (
        <TermRow
          styles={styles}
          words={words}
          term={deed.term}
          kind={kindOf(worthOf(styles, value))}
          onChange={(term) => set({ ...deed, term }, 'deed term')}
        />
      ) : null}
      {deed.does === 'set' && value !== undefined ? (
        <WorthRow
          styles={styles}
          words={words}
          label={words.deedTo}
          style={deed.style}
          value={deed.to}
          onChange={(to) => set({ ...deed, to }, 'deed to')}
        />
      ) : null}
    </>
  );
}

type DeedPartProps = SomeProps & { commands: Commands; shape: Shape };
/** What a shape on a screen does by itself while the screens are tried. */
export function DeedPart({ editor, commands, words, ids, shape }: DeedPartProps) {
  const { deeds = [] } = shape;
  const isShown =
    deeds.length > 0 ||
    shape.starts === true ||
    (isPlayable(editor.diagram(), editor.page()) && isOnScreen(editor.scene(), shape.id));
  const scene = editor.scene();
  // With lines among them, that part is about where the lines lead
  if (!isShown || ids.some((id) => scene.lines.has(id))) return null;
  const styles = commands.styles();
  const films = filmsFrom(scene, shape.id);
  const screens = isWholeScreen(scene, shape.id) ? [] : screensFrom(scene, shape.id);
  /** Two fields can change before the panel is drawn again, so each is told of the deeds as they are by then. */
  const put = (change: (now: readonly Deed[]) => readonly Deed[], group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) => {
          if (thing.kind !== 'shape') return thing;
          const next = change(thing.deeds ?? []);
          return { ...thing, deeds: next.length === 0 ? undefined : next };
        }),
      group === undefined ? {} : { group },
    );
  };
  return (
    <section className={s['part']} aria-label={words.passage}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.passage}
        </Heading>
        <ToolButton
          icon={<PlusIcon />}
          label={words.addDeed}
          onClick={() => put((now) => [...now, { does: 'back' }])}
        />
      </div>
      {shape.starts === true || isWholeScreen(editor.scene(), shape.id) ? (
        <Choice
          type="checkbox"
          checked={shape.starts === true}
          onChange={(starts: boolean) => {
            editor.edit((page) =>
              patched(page, ids, (thing) =>
                thing.kind === 'shape' ? { ...thing, starts: starts || undefined } : thing,
              ),
            );
          }}
        >
          {words.starts}
        </Choice>
      ) : null}
      {screens.length === 0 || ids.length > 1 ? null : (
        <ChooseRow
          label={words.leads}
          value={leadsTo(scene, shape.id) ?? ''}
          options={[
            ['', words.leadsNowhere],
            ...screens.map(({ id, name }) => [id, name] as const),
          ]}
          onChange={(to) => leadTo(editor, shape.id, to === '' ? undefined : sure(ThingId, to))}
        />
      )}
      {deeds.length === 0 ? <Muted>{words.noDeeds}</Muted> : null}
      {deeds.map((deed, i) => {
        const number = i + 1;
        const set = (change: (now: Deed) => Deed, group?: string): void => {
          put(
            (now) => now.map((one, j) => (i === j ? change(one) : one)),
            group === undefined ? undefined : `${group} ${String(number)}`,
          );
        };
        return (
          <div
            key={words.deedNumber(number)}
            role="group"
            aria-label={words.deedNumber(number)}
            className={s['paint']}
          >
            <DoesRows
              deed={deed}
              styles={styles}
              films={films}
              words={words}
              set={(next, group) => set(({ trigger, when }) => ({ ...next, trigger, when }), group)}
              onRemove={() => put((now) => now.toSpliced(i, 1))}
              removes={words.removeDeed(number)}
            />
            <TriggerRows
              words={words}
              trigger={deed.trigger}
              isFilm={shape.film !== undefined}
              onChange={(trigger, group) => set((now) => ({ ...now, trigger }), group)}
            />
            <CheckRows
              styles={styles}
              words={words}
              check={deed.when}
              onChange={(when, group) => set((now) => ({ ...now, when }), group)}
            />
          </div>
        );
      })}
    </section>
  );
}
