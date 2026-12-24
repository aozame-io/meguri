/** How wide an SVG picture is for its height, as its first tag says. */

/** That much holds the first tag, with what may stand before it. Divisible by 4, as base64 is read. */
const HEAD = 8192;

function headOf(address: string): string | undefined {
  const comma = address.indexOf(',');
  const data = address.slice(comma + 1, comma + 1 + HEAD);
  try {
    if (address.slice(0, comma).endsWith(';base64')) return atob(data);
    // The cut may go through the last sign
    return decodeURIComponent(data.replace(/%[\dA-F]{0,1}$/iu, ''));
  } catch {
    return undefined;
  }
}
const lengthIn = (tag: string, name: string): number =>
  Number(
    new RegExp(`\\s${name}\\s*=\\s*["']\\s*(?<size>[\\d.]+)(?:px)?\\s*["']`, 'u').exec(tag)
      ?.groups?.['size'],
  );

export function svgRatio(address: string): number | undefined {
  const tag = /<svg\s[^>]*>/u.exec(headOf(address) ?? '')?.[0];
  if (tag === undefined) return undefined;
  const box = /\sviewBox\s*=\s*["'](?<box>[^"']+)["']/u.exec(tag)?.groups?.['box'];
  const sides =
    box
      ?.trim()
      .split(/[\s,]+/u)
      .map(Number) ?? [];
  const [across, down] = [sides[2], sides[3]];
  // All of the box is stretched into the picture, so its form counts before the size
  const ratio =
    across !== undefined && down !== undefined
      ? across / down
      : lengthIn(tag, 'width') / lengthIn(tag, 'height');
  return Number.isFinite(ratio) && ratio > 0 ? ratio : undefined;
}
