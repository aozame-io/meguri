/** Videos while a drawing is edited: how one comes from a file, how it plays, and the sign on it. */
import { middle } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { FILM_TYPES, filmWith, MOST_FILM, type FilmWays } from '../film';
import type { Page } from '../model';
import type { Editor } from './editor';
import { patched } from './edits';
import type { OverlayOptions } from './overlay';

export const isFilm = ({ type }: Blob): boolean => FILM_TYPES.some((one) => one === type);
export const isTooLarge = (file: Blob): boolean => isFilm(file) && file.size > MOST_FILM;

/** The picture that stands for it is no wider or higher than this. */
const MOST = 1280;
/** A moment after the start: many begin with black. */
const EARLY = 0.1;
const LONGEST_WAIT = 10_000;

const told = (video: HTMLVideoElement, name: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(new Error('the video does not load')), LONGEST_WAIT);
    const done = (then: () => void) => () => {
      clearTimeout(late);
      then();
    };
    video.addEventListener(name, done(resolve), { once: true });
    video.addEventListener(
      'error',
      done(() => reject(new Error('the video cannot be shown'))),
      { once: true },
    );
  });
/** A picture from near its start, and how large it is. */
export async function pictureFrom(
  src: string,
  page: Document,
): Promise<{ readonly image: string; readonly width: number; readonly height: number }> {
  const video = page.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const loaded = told(video, 'loadeddata');
  video.src = src;
  await loaded;
  const sought = told(video, 'seeked');
  video.currentTime = Math.min(EARLY, video.duration / 2);
  await sought;
  const { videoWidth: width, videoHeight: height } = video;
  const scale = Math.min(1, MOST / Math.max(width, height));
  const canvas = page.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (width === 0 || height === 0 || context === null) throw new Error('nothing to see in it');
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return { image: canvas.toDataURL('image/jpeg', 0.85), width, height };
}

const withFilm = (page: Page, ids: readonly string[], ways: FilmWays | undefined): Page =>
  patched(page, ids, (thing) => {
    if (thing.kind !== 'shape' || thing.film === undefined) return thing;
    const { film, ...rest } = thing;
    return ways === undefined ? rest : { ...rest, film: filmWith(film, { ...film, ...ways }) };
  });
export const filmCommands = (editor: Editor) => ({
  /** Says how the chosen videos play. */
  playFilm(ways: FilmWays): void {
    editor.edit((page) => withFilm(page, editor.selection(), ways));
  },
  /** Leaves only the picture of the chosen videos. */
  stillFilm(): void {
    editor.edit((page) => withFilm(page, editor.selection(), undefined));
  },
});

/** Smaller than this there is no room for the sign. */
const LEAST = 48;
/** Tells a video from a picture, as neither moves here. */
export function filmMarks({ scene, view, seen }: OverlayOptions): Mark[] {
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'shape' || thing.film === undefined || !seen(thing.id)) return [];
    const box = scene.placed.get(thing.id)?.box;
    if (box === undefined || Math.min(box.width, box.height) * view.scale < LEAST) return [];
    const { x, y } = toScreen(view, middle(box));
    return [
      mark('g', { 'data-part': 'film', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, [
        mark('circle', { r: 16 }),
        mark('path', { d: 'M-5 -8 L9 0 L-5 8 Z' }),
      ]),
    ];
  });
}
