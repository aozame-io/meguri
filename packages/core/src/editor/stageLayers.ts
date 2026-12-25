/** The two places that a stage paints: the page, and the frames and handles over it. */
export type StageLayers = readonly [paper: SVGElement, over: SVGElement];

const SVG = 'http://www.w3.org/2000/svg';

function layersIn(host: HTMLElement): StageLayers {
  const layer = (name: string): SVGElement => {
    const svg = host.ownerDocument.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', name);
    host.append(svg);
    return svg;
  };
  return [layer('meguri-paper'), layer('meguri-over')];
}

let make = layersIn;
export const layersOf = (host: HTMLElement): StageLayers => make(host);
/** Every stage from now on paints into these, in place of elements in its host: a window that draws them itself keeps them elsewhere. */
export function paintInto(layers: (host: HTMLElement) => StageLayers): void {
  make = layers;
}
