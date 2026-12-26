/** Whether a text is an SVG. It stands alone: what reads one is only loaded for the first. */
const BEFORE =
  /^\uFEFF?\s*(?:<\?xml[^>]*\?>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE[^>[]*(?:\[[^\]]*\])?\s*>\s*)*/iu;
/** Without what may stand before the picture itself. */
export const bareSvg = (text: string): string => text.replace(BEFORE, '');
export const isSvg = (text: string): boolean =>
  /^<(?:\w+:)?svg[\s>]/u.test(bareSvg(text)) && /<\/(?:\w+:)?svg>\s*$/u.test(text);
