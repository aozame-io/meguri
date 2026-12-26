/** A video in a shape. The picture of the shape is one from it, and stands for it wherever nothing moves. */
import type { Fit } from './picture';

/** Left out, it starts by itself, begins again at its end, and makes no sound. */
export type Film = {
  /** The video itself, as a `data:` address. */
  readonly src: string;
  /** Whether it stands still until it is pressed. */
  readonly waits?: boolean | undefined;
  /** Whether it stops at its end. */
  readonly once?: boolean | undefined;
  readonly sounds?: boolean | undefined;
};
export const FILM_WAYS = ['waits', 'once', 'sounds'] as const;
export type FilmWay = (typeof FILM_WAYS)[number];
export type FilmWays = Partial<Record<FilmWay, boolean | undefined>>;
/** The kinds that the browsers of today show. */
export const FILM_TYPES = ['video/mp4', 'video/webm'] as const;
export const FILM_ADDRESS = /^data:video\/[\w.+-]+[;,]/u;
/** It lies in the file of the drawing, which has to be saved and opened as a whole. */
export const MOST_FILM = 20 * 1024 * 1024;

/** Only what is switched on is written down. */
export const filmWith = ({ src }: Film, ways: FilmWays): Film => ({
  src,
  ...Object.fromEntries(FILM_WAYS.flatMap((way) => (ways[way] === true ? [[way, true]] : []))),
});

const FITS: Readonly<Record<Fit | 'whole', string>> = {
  whole: 'contain',
  cover: 'cover',
  stretch: 'fill',
};
type Shown = { readonly image: string | undefined; readonly fit?: Fit | undefined };
/** Shows it on a page. It moves as soon as it is told to. */
export function filmOn(page: Document, film: Film, { image, fit }: Shown): HTMLVideoElement {
  const video = page.createElement('video');
  video.playsInline = true;
  video.muted = film.sounds !== true;
  video.loop = film.once !== true;
  if (image !== undefined) video.setAttribute('poster', image);
  video.style.objectFit = FITS[fit ?? 'whole'];
  video.src = film.src;
  return video;
}
/** Starts it. A browser may not let one with sound begin before somebody pressed something: then it stands still. */
export async function start(video: HTMLVideoElement): Promise<void> {
  try {
    await video.play();
  } catch {
    // It waits for a press
  }
}
