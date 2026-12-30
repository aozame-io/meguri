/** Text that goes along a line in place of standing in a box: each letter has a place and a turn of its own. */
import { between, distance, type Box, type Point } from '../canvas/geometry';
import { tidy, tidyPart } from '../canvas/marks';
import type { Run, RichText, TextLook } from '../model';
import { flattened, strokesOf, type Path } from '../shapes/path';
import { AWAY } from '../textFlow';
import { broken, fontOf, lettersIn, type Measure } from './text';
import type { Piece } from './textLines';

/** A way of straight pieces, with how far it is to each point. */
type Track = {
  readonly points: readonly Point[];
  readonly far: readonly number[];
  readonly closed: boolean;
};
const trackOf = (points: readonly Point[], closed: boolean): Track => {
  let sum = 0;
  const far = points.map((point, i) => {
    sum += distance(points[i - 1] ?? point, point);
    return sum;
  });
  return { points, far, closed };
};
const lengthOf = ({ far }: Track): number => far.at(-1) ?? 0;

/** The area with a sign: more than 0 where it goes around as a clock does. */
const roomIn = (points: readonly Point[]): number =>
  points.reduce((sum, { x, y }, i) => {
    const next = points[(i + 1) % points.length] ?? { x, y };
    return sum + x * next.y - next.x * y;
  }, 0);

/**
 * The first line of a form. A closed one begins at the middle of its lower side and goes around as a clock does, so that half
 * of the way is at its upper side whatever the form is made of.
 */
function trackIn(path: Path, box: Pick<Box, 'width' | 'height'>): Track | undefined {
  const [stroke] = strokesOf(path);
  if (stroke === undefined) return undefined;
  const all = flattened(stroke);
  const points = all.filter((point, i) => i === 0 || distance(all[i - 1] ?? point, point) > 1e-6);
  if (points.length < 2) return undefined;
  if (stroke.at(-1)?.by !== 'close') return trackOf(points, false);
  const ring = distance(points[0] ?? { x: 0, y: 0 }, points.at(-1) ?? { x: 0, y: 0 }) < 1e-6;
  const open = ring ? points.slice(0, -1) : points;
  const around = roomIn(open) < 0 ? open.toReversed() : open;
  const below = { x: box.width / 2, y: box.height };
  // Between two corners the middle of a side is no point of its own yet
  const sides = around.map((from, i) => {
    const to = around[(i + 1) % around.length] ?? from;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const part = ((below.x - from.x) * dx + (below.y - from.y) * dy) / (dx * dx + dy * dy || 1);
    return between(from, to, Math.min(1, Math.max(0, part)));
  });
  const ways = sides.map((point) => distance(point, below));
  const first = ways.indexOf(Math.min(...ways));
  const start = sides[first] ?? below;
  return trackOf([start, ...around.slice(first + 1), ...around.slice(0, first + 1), start], true);
}
const turnedBack = ({ points, closed }: Track): Track => trackOf(points.toReversed(), closed);

/** The place so far along the way. Beyond the end of an open one it goes straight on. */
function placeAt(track: Track, far: number): Point | undefined {
  const { points, far: all, closed } = track;
  const length = lengthOf(track);
  if (length === 0) return undefined;
  const way = closed ? ((far % length) + length) % length : far;
  const after = all.findIndex((one, i) => i > 0 && one >= way);
  const i = after === -1 ? points.length - 1 : after;
  const [from, to] = [points[i - 1], points[i]];
  if (from === undefined || to === undefined) return undefined;
  const [begun, side] = [all[i - 1] ?? 0, distance(from, to)];
  return between(from, to, side === 0 ? 0 : (way - begun) / side);
}
/** How the way goes there, over a part of it that is so long: a curve is made of straight pieces, which would be seen. */
function turnAt(track: Track, far: number, long: number): number {
  const half = Math.max(1, long) / 2;
  const [from, to] = [placeAt(track, far - half), placeAt(track, far + half)];
  if (from === undefined || to === undefined) return 0;
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

export type Letter = { readonly run: Run; readonly text: string; readonly transform: string };
type Spaced = { readonly piece: Piece; readonly text: string; readonly width: number };
/** A letter is as wide as it is beside the next one. */
function spaced(piece: Piece, look: TextLook, measure: Measure): Spaced[] {
  const font = fontOf(piece.run, look);
  const letters = lettersIn(piece.text);
  return letters.map((text, i) => {
    const next = letters[i + 1];
    const width =
      next === undefined ? measure(text, font) : measure(text + next, font) - measure(next, font);
    return { piece, text, width: width + look.letterSpacing };
  });
}

/** What a text goes along, and whether that may be turned around so that the text can be read. */
export type Guide = { readonly track: Track; readonly readable: boolean };
/** The line of a shape. */
export function guideAround(path: Path, box: Pick<Box, 'width' | 'height'>): Guide | undefined {
  const track = trackIn(path, box);
  return track && { track, readable: false };
}
/** The way between two things has no inside, so what is on its other side stands below it. */
export const guideOn = (points: readonly Point[]): Guide => ({
  track: trackOf(points, false),
  readable: true,
});
/** The room that capitals take up, in font sizes. */
const CAPITALS = 0.72;
/** Where each letter of a text stands on a way. All of it is one line there. */
export function lettersAlong(
  text: RichText,
  look: TextLook,
  { track: whole, readable }: Guide,
  measure: Measure,
): Letter[] {
  const { along = 0.5, alongAway = AWAY, alongOther = false, align } = look;
  const isUnread = readable && Math.abs(turnAt(whole, along * lengthOf(whole), look.size)) > 90.001;
  const isBack = readable ? isUnread : alongOther;
  const track = isBack ? turnedBack(whole) : whole;
  const plain = { ...look, direction: undefined, firstIndent: undefined };
  const all = broken(text, plain, measure).flatMap(({ pieces: [first, ...others] }, i) => {
    if (first === undefined) return [];
    const space = i === 0 ? [] : spaced({ ...first, text: ' ' }, look, measure);
    return [space, ...[first, ...others].map((piece) => spaced(piece, look, measure))].flat();
  });
  const width = all.reduce((sum, letter) => sum + letter.width, 0);
  const part = isBack ? 1 - along : along;
  const down = readable && alongOther ? alongAway + CAPITALS * look.size : -alongAway;
  let far = part * lengthOf(track) - { left: 0, center: width / 2, right: width }[align];
  return all.flatMap(({ piece, text: letter, width: wide }) => {
    const at = placeAt(track, far + wide / 2);
    const angle = turnAt(track, far + wide / 2, wide);
    far += wide;
    if (at === undefined || letter.trim() === '') return [];
    const place = `translate(${String(tidy(at.x))} ${String(tidy(at.y))})`;
    return [
      {
        run: piece.run,
        text: letter,
        transform: `${place} rotate(${String(tidyPart(angle))}) translate(0 ${String(tidy(down))})`,
      },
    ];
  });
}
