/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { buildSite, drawSvg, siteInOne, type VideoKind } from '@meguri-dev/core';
import { isPlayable } from '@meguri-dev/core/internal';
import { drawReact, videoKinds } from '@meguri-dev/core/later';

import { useEffect, useState } from '#jsx';
import { Button, Choice, CopyButton, DialogActions, Disclosure, Muted } from '#najimu-ui';

import type { PictureLook } from './downloads';
import { ChooseRow, NumberRow } from './fields';
import type { Pictured, PictureWindowProps } from './pictureWindow';
import { svgSize } from './sheets';

import s from './picture.module.css';

type Kind = 'png' | 'jpeg' | 'webp' | 'svg' | 'gif' | VideoKind | 'site' | 'html' | 'react';
/** Kinds that are drawn where they are seen: they can go by the theme there, and move. */
const isLive = (kind: Kind): boolean => kind === 'svg' || kind === 'react';
/** What a file of this kind can hold. A JPEG is never seen through, and in a GIF what moved away would stay. */
const CAN: Readonly<Record<Kind, { clear?: true; embed?: true; quality?: true }>> = {
  png: { clear: true, embed: true },
  jpeg: { quality: true },
  webp: { clear: true, quality: true },
  svg: { clear: true, embed: true },
  gif: {},
  mp4: {},
  webm: {},
  site: {},
  html: { embed: true },
  react: { clear: true },
};
const SCALES = ['1', '2', '3', '4'] as const;

/** The page that is built, as it works. What it does stays in it: it has an origin of its own. */
function SitePreview({ of, title }: { of: Pictured; title: string }) {
  const { diagram, page, formulas, screens } = of;
  const [html, setHtml] = useState('');
  useEffect(() => {
    let isGone = false;
    const build = async (): Promise<void> => {
      const site = await buildSite(diagram, { page, formulas, screens });
      if (!isGone && site !== undefined) setHtml(siteInOne(site));
    };
    void build();
    return () => {
      isGone = true;
    };
  }, [diagram, page, formulas, screens]);
  // oxlint-disable-next-line jsx-safety/no-html-string -- its script has to run to try it, and `sandbox` keeps that away from the app
  return <iframe title={title} sandbox="allow-scripts" srcDoc={html} />;
}

const VIDEO_NAMES = { mp4: 'MP4', webm: 'WebM' } as const;
/** The kinds of videos that this browser can make, once it has said so. */
function useVideos(isWorthOne: boolean): readonly VideoKind[] {
  const [kinds, setKinds] = useState<readonly VideoKind[]>([]);
  useEffect(() => {
    const ask = async (): Promise<void> => setKinds(await videoKinds());
    if (isWorthOne) void ask();
  }, [isWorthOne]);
  return isWorthOne ? kinds : [];
}

export type PictureFormProps = Omit<PictureWindowProps, 'of'> & { of: Pictured };
/** What can be said about the picture, beside how it looks then. */
export function PictureForm({ id, of, words, onDownload }: PictureFormProps) {
  const [kind, setKind] = useState<Kind>('png');
  const [chosen, setChosen] = useState(false);
  const [scale, setScale] = useState(2);
  const [margin, setMargin] = useState(of.diagram.pages[of.page]?.slide === undefined ? 10 : 0);
  const [clear, setClear] = useState(false);
  const [colors, setColors] = useState<'light' | 'dark' | 'reader'>('light');
  const [grid, setGrid] = useState(false);
  const [quality, setQuality] = useState(90);
  const [editable, setEditable] = useState(false);
  const [moves, setMoves] = useState(true);
  const can = CAN[kind];
  const theme = colors === 'reader' && !isLive(kind) ? 'light' : colors;
  const dark = theme === 'dark';
  const isClear = clear && can.clear === true;
  const look: PictureLook = {
    margin,
    scale,
    background: isClear ? 'none' : undefined,
    theme,
    grid,
    quality: quality / 100,
    // Only these move by themselves, and nothing else asks
    ...(isLive(kind) && { moves }),
  };
  const { diagram, page, formulas, screens } = of;
  const things = diagram.pages[page]?.things ?? [];
  const isMoving = things.some((thing) => thing.kind !== 'layer' && thing.motion !== undefined);
  const flows =
    isMoving || things.some((thing) => thing.kind === 'line' && thing.flow !== undefined);
  const videos = useVideos(flows);
  const shown = diagram.pages[page];
  const hasScreens = shown !== undefined && isPlayable(diagram, shown);
  const isPages = kind === 'html' || kind === 'site';
  const only = chosen && !isPages ? of.chosen : undefined;
  const draw = (as: typeof theme): string =>
    drawSvg(diagram, { ...look, theme: as, page, only, formulas, screens });
  const svg = draw(theme);
  // Both that it can become
  const seen = theme === 'reader' ? [draw('light'), draw('dark')] : [svg];
  // Read by whoever takes it, and not run here
  const code =
    kind === 'svg'
      ? svg
      : kind === 'react'
        ? drawReact(diagram, { ...look, page, only, formulas, screens })
        : undefined;
  // A PNG is white behind where the page says nothing, an SVG has nothing there
  const { background, slide } = diagram.pages[page] ?? {};
  const isBare = isClear || (isLive(kind) && background === undefined && slide === undefined);
  const [width, height] = svgSize(svg).map((side) => Math.ceil(isLive(kind) ? side : side * scale));
  const all: Partial<Record<Kind, string>> = {
    site: words.siteHolds,
    html: words.htmlHolds,
    react: words.reactHolds,
  };
  const holds = all[kind];
  return (
    <>
      <div className={s['window']}>
        <figure
          className={s['preview']}
          data-paper={theme === 'reader' ? 'both' : isBare ? 'none' : dark ? 'dark' : 'light'}
        >
          {kind === 'site' ? (
            <SitePreview of={of} title={words.preview} />
          ) : (
            seen.map((one, i) => (
              <img
                key={['light', 'dark'][i]}
                src={`data:image/svg+xml,${encodeURIComponent(one)}`}
                alt={i === 0 ? words.preview : ''}
              />
            ))
          )}
        </figure>
        <div className={s['rows']}>
          <ChooseRow
            label={words.fileKind}
            value={kind}
            options={[
              ['png', 'PNG'],
              ['jpeg', 'JPEG'],
              ['webp', 'WebP'],
              ['svg', 'SVG'],
              // Only what moves is worth one
              ...(flows ? [['gif', 'GIF'] as const] : []),
              ...videos.map((one) => [one, VIDEO_NAMES[one]] as const),
              ...(hasScreens ? [['site', 'HTML/CSS/JS'] as const] : []),
              ['html', 'HTML'],
              ['react', 'React'],
            ]}
            onChange={setKind}
          />
          {isPages || of.chosen.length === 0 ? null : (
            <ChooseRow
              label={words.pictureOf}
              value={chosen ? 'chosen' : 'page'}
              options={[
                ['page', words.wholePage],
                ['chosen', words.onlyChosen],
              ]}
              onChange={(to) => setChosen(to === 'chosen')}
            />
          )}
          {holds === undefined ? null : <Muted>{holds}</Muted>}
          {isPages ? null : (
            <div role="status">
              <Muted>{words.pictureSize(width ?? 1, height ?? 1)}</Muted>
            </div>
          )}
          {kind === 'site' ? null : (
            <Disclosure title={words.pictureSettings} level={3}>
              <div className={s['more']}>
                {isPages ? null : (
                  <>
                    {isLive(kind) ? null : (
                      <ChooseRow
                        label={words.pictureScale}
                        value={String(scale)}
                        options={SCALES.map((one) => [one, `${one}×`])}
                        onChange={(to) => setScale(Number(to))}
                      />
                    )}
                    <NumberRow
                      label={words.margin}
                      value={margin}
                      min={0}
                      max={1000}
                      unit="px"
                      onChange={setMargin}
                    />
                    {can.quality === undefined ? null : (
                      <NumberRow
                        label={words.quality}
                        value={quality}
                        min={1}
                        max={100}
                        unit="%"
                        onChange={setQuality}
                      />
                    )}
                    {can.clear === undefined ? null : (
                      <ChooseRow
                        label={words.behind}
                        value={clear ? 'none' : 'page'}
                        options={[
                          ['page', words.asThePage],
                          ['none', words.transparent],
                        ]}
                        onChange={(to) => setClear(to === 'none')}
                      />
                    )}
                    <ChooseRow
                      label={words.colorsFor}
                      value={theme}
                      options={[
                        ['light', words.lightPage],
                        ['dark', words.darkPage],
                        ...(isLive(kind) ? [['reader', words.readerPage] as const] : []),
                      ]}
                      onChange={setColors}
                    />
                    <Choice type="checkbox" checked={grid} onChange={setGrid}>
                      {words.withGrid}
                    </Choice>
                    {isLive(kind) && isMoving ? (
                      <Choice type="checkbox" checked={moves} onChange={setMoves}>
                        {words.svgMoves}
                      </Choice>
                    ) : null}
                  </>
                )}
                {can.embed === undefined ? null : (
                  <Choice type="checkbox" checked={editable} onChange={setEditable}>
                    {words.canEdit}
                  </Choice>
                )}
              </div>
            </Disclosure>
          )}
        </div>
      </div>
      <DialogActions>
        <Button closes={id}>{words.cancel}</Button>
        {code === undefined ? null : (
          <CopyButton text={code} label={words.copyCode} copiedLabel={words.codeCopied} />
        )}
        <Button
          emphasis="strong"
          closes={id}
          onClick={() =>
            onDownload(
              editable && (kind === 'png' || kind === 'svg' || kind === 'html')
                ? `drawio.${kind}`
                : kind,
              chosen,
              look,
            )
          }
        >
          {words.download}
        </Button>
      </DialogActions>
    </>
  );
}
