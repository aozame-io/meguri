/** The videos on a screen while it is tried. What stands before one in the drawing is drawn before it here too. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { mark, paint, type Mark } from '../canvas/marks';
import { filmOn, start } from '../film';
import type { Shape } from '../model';
import { radiusRule } from '../shapes/corners';
import type { FilmAct } from '../trigger';
import { directed } from './directing';
import { isStill } from './passing';
import { px } from './sizes';

const SVG = 'http://www.w3.org/2000/svg';
type Drawn = { readonly id: ThingId; readonly mark: Mark };
/** Where a video stands, from the corner of the screen. */
export type Standing = {
  readonly shape: Shape;
  readonly box: Box;
  /** What frames leave of it, in the words of CSS. */
  readonly cut: string;
  readonly rotation: number;
};

const place = (video: HTMLVideoElement, { shape, box, cut, rotation }: Standing): void => {
  Object.assign(video.style, {
    left: px(box.x),
    top: px(box.y),
    width: px(box.width),
    height: px(box.height),
    transform: rotation === 0 ? '' : `rotate(${String(rotation)}deg)`,
    borderRadius: radiusRule(shape),
    clipPath: cut,
    opacity: String(shape.look.opacity),
  });
};

export function createFilms(frame: HTMLElement, onChange: () => void) {
  const page = frame.ownerDocument;
  const layers: SVGSVGElement[] = [];
  const videos = new Map<ThingId, { readonly src: string; readonly video: HTMLVideoElement }>();
  const layerAt = (i: number): SVGSVGElement => {
    const svg = layers[i] ?? page.createElementNS(SVG, 'svg');
    layers[i] = svg;
    return svg;
  };
  const made = (id: ThingId, { film, image, fit }: Shape): HTMLVideoElement | undefined => {
    if (film === undefined) return undefined;
    const known = videos.get(id);
    if (known?.src === film.src) return known.video;
    known?.video.remove();
    const video = filmOn(page, film, { image, fit });
    // What begins with it is found by this
    video.dataset['film'] = id;
    // The buttons on the screen say what it does
    video.setAttribute('aria-hidden', 'true');
    ['play', 'pause'].forEach((name) => {
      video.addEventListener(name, onChange);
    });
    videos.set(id, { src: film.src, video });
    if (film.waits !== true && !isStill(page.defaultView)) void start(video);
    return video;
  };
  return {
    /** Draws a screen from the back to the front. `standing` is asked for each: nothing for what is no video, or is not seen. */
    paint(
      viewBox: string,
      drawn: readonly Drawn[],
      standing: (id: ThingId) => Standing | undefined,
    ): void {
      const parts: Mark[][] = [[]];
      const seen = drawn.flatMap(({ id, mark: look }) => {
        parts.at(-1)?.push(look);
        const at = standing(id);
        const video = at && made(id, at.shape);
        if (at === undefined || video === undefined) return [];
        place(video, at);
        parts.push([]);
        return [{ id, video }];
      });
      const kept = new Set(seen.map(({ id }) => id));
      videos.forEach(({ video }, id) => {
        if (kept.has(id)) return;
        video.remove();
        videos.delete(id);
      });
      layers.splice(parts.length).forEach((svg) => {
        svg.remove();
      });
      parts.forEach((marks, i) => {
        const svg = layerAt(i);
        paint(svg, mark('svg', { viewBox, 'aria-hidden': 'true' }, marks));
        const { video } = seen[i - 1] ?? {};
        // One that is put elsewhere stops, so only what stands wrong is moved
        const before = i === 0 ? undefined : layers[i - 1];
        if (video !== undefined && before?.nextSibling !== video) before?.after(video);
        const last = video ?? before;
        if (last === undefined ? svg.parentNode !== frame : last.nextSibling !== svg) {
          if (last === undefined) frame.append(svg);
          else last.after(svg);
        }
      });
    },
    /** Whether it stands still. `undefined` for what is no video. */
    isPaused: (id: ThingId): boolean | undefined => videos.get(id)?.video.paused,
    /** Does that with the video that is meant, or with each where that is not here. */
    direct(act: FilmAct): void {
      const known = videos.get(act.film ?? NO_THING);
      (known === undefined ? [...videos.values()] : [known]).forEach(({ video }) => {
        directed(video, act);
      });
    },
    /** Starts it, or lets it stand still. */
    toggle(id: ThingId): void {
      const video = videos.get(id)?.video;
      if (video?.paused === true) void start(video);
      else video?.pause();
    },
  };
}
