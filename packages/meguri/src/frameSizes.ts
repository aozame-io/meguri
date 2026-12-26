/** The sizes that a frame can be given by name: of paper, of screens, and of pictures for the web. */
import { paperFrom, PAPERS } from './sheets';

export const SIZE_GROUPS = ['papers', 'phones', 'tablets', 'computers', 'posts'] as const;
export type SizeGroup = (typeof SIZE_GROUPS)[number];
/** The names that are words. Those of papers and devices are the same in each language. */
export type SizeName = 'postcard' | 'card' | 'square' | 'tall' | 'story' | 'link' | 'thumbnail';
export type Size = { readonly width: number; readonly height: number };
type Sides = readonly [width: number, height: number];

const onPaper = ([width, height]: Sides): Sides => [paperFrom(width), paperFrom(height)];
const of = (sizes: Readonly<Record<string, Sides>>): readonly (readonly [string, Sides])[] =>
  Object.entries(sizes);
/** Screens in CSS pixels, as pages of the web see them. */
export const FRAME_SIZES: Readonly<Record<SizeGroup, readonly (readonly [string, Sides])[]>> = {
  papers: of({ ...PAPERS, postcard: [100, 148], card: [91, 55] }).map(
    ([name, sides]) => [name, onPaper(sides)] as const,
  ),
  phones: of({
    'iPhone 17 / 17 Pro': [402, 874],
    'iPhone 17 Pro Max': [440, 956],
    'iPhone Air': [420, 912],
    'iPhone 16e / 14': [390, 844],
    'iPhone SE': [375, 667],
    Android: [412, 917],
  }),
  tablets: of({
    'iPad mini': [744, 1133],
    iPad: [820, 1180],
    'iPad Pro 11″': [834, 1210],
    'iPad Pro 13″': [1032, 1376],
  }),
  computers: of({
    '1280 × 832': [1280, 832],
    '1366 × 768': [1366, 768],
    '1440 × 1024': [1440, 1024],
    '1920 × 1080': [1920, 1080],
    '2560 × 1440': [2560, 1440],
  }),
  posts: of({
    square: [1080, 1080],
    tall: [1080, 1350],
    story: [1080, 1920],
    link: [1200, 630],
    thumbnail: [1280, 720],
  }),
};

const ALL = SIZE_GROUPS.flatMap((group) => FRAME_SIZES[group]);
/** Files round the sides in their own way. */
const isNear = ([width, height]: Sides, size: Size): boolean =>
  Math.abs(width - size.width) <= 1 && Math.abs(height - size.height) <= 1;

/** The name of a size, also of one that lies on its side. */
export const sizeNameOf = (size: Size): string | undefined => {
  const lying = { width: size.height, height: size.width };
  const found =
    ALL.find(([, sides]) => isNear(sides, size)) ?? ALL.find(([, sides]) => isNear(sides, lying));
  return found?.[0];
};
export const sizeCalled = (name: string): Size | undefined => {
  const sides = ALL.find(([one]) => one === name)?.[1];
  return sides === undefined ? undefined : { width: sides[0], height: sides[1] };
};
