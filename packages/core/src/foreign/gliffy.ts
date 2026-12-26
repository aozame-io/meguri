import { DiagramError } from '../file/error';
/** Opens the files of Gliffy (`.gliffy`). They are only read, by way of the elements that a `.drawio` file has. */
import { numberOf } from '../file/find';
import { readDrawio } from '../file/read';
import { el, writeXml, type XmlElement } from '../file/xml';
import type { Diagram } from '../model';
import { gliffyStyle, headOf } from './gliffyForms';

type Raw = Readonly<Record<string, unknown>>;
const isRaw = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const rawIn = (value: unknown): Raw => (isRaw(value) ? value : {});
const listIn = (value: unknown): readonly Raw[] =>
  Array.isArray(value) ? value.filter((one: unknown) => isRaw(one)) : [];
const textIn = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const FAR = 1e6;
const numberIn = (value: unknown, standard = 0): number =>
  Math.min(FAR, Math.max(-FAR, numberOf(textIn(value), standard)));
/** Nothing that ends a word of a style may be in it. */
const colorIn = (value: unknown): string | undefined => {
  const color = textIn(value).trim();
  return /^#[\da-f]{3,8}$|^[a-z]+$/iu.test(color) ? color : undefined;
};

export const isGliffy = (file: unknown): boolean =>
  isRaw(file) &&
  (textIn(file['contentType']).startsWith('application/gliffy') ||
    (isRaw(file['stage']) && Array.isArray(file['stage']['objects'])));

/** Groups can lie in each other, but a file that never ends does not. */
const DEEPEST = 100;
type Spot = { readonly x: number; readonly y: number };
type Pictures = ReadonlyMap<string, string>;

function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(''));
}
/** The pictures that are in the file, as a style has them. */
const picturesIn = (file: Raw): Pictures =>
  new Map(
    listIn(rawIn(file['embeddedResources'])['resources']).flatMap((one): [string, string][] => {
      const [type, data] = [textIn(one['mimeType']), textIn(one['data'])];
      if (!/^image\/[a-z+.-]+$/u.test(type) || data === '') return [];
      // Drawings are in it as they are, and all others as a text for bytes
      const packed = data.trimStart().startsWith('<') ? base64(data) : data.replaceAll(/\s/gu, '');
      return [[textIn(one['id']), `data:${type},${packed}`]];
    }),
  );

const place = (attrs: Readonly<Record<string, number>>, inside: XmlElement[] = []): XmlElement =>
  el(
    'mxGeometry',
    {
      ...Object.fromEntries(Object.entries(attrs).map(([name, value]) => [name, String(value)])),
      as: 'geometry',
    },
    inside,
  );
const pointAt = ({ x, y }: Spot, as?: string): XmlElement =>
  el('mxPoint', { x: String(x), y: String(y), ...(as === undefined ? {} : { as }) });

/** Where a text stands in its shape or beside it. */
function textStyle(text: Raw): string {
  const html = textIn(text['html']);
  const align = /text-align:\s*(?<side>left|center|right)/u.exec(html)?.groups?.['side'];
  const valign = textIn(text['valign']);
  const [across, down] = [textIn(text['hposition']), textIn(text['vposition'])];
  return [
    `align=${align ?? 'center'};`,
    /^(?:top|middle|bottom)$/u.test(valign) ? `verticalAlign=${valign};` : '',
    /^(?:left|right)$/u.test(across)
      ? `labelPosition=${across};align=${across === 'left' ? 'right' : 'left'};`
      : '',
    down === 'above' ? 'verticalLabelPosition=top;verticalAlign=bottom;' : '',
    down === 'below' ? 'verticalLabelPosition=bottom;verticalAlign=top;' : '',
  ].join('');
}

function strokeStyle(look: Raw): string {
  const [stroke, width] = [colorIn(look['strokeColor']), numberIn(look['strokeWidth'], 1)];
  const dashes = /^\d+(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)*$/u.exec(textIn(look['dashStyle']));
  return [
    `strokeColor=${width === 0 ? 'none' : (stroke ?? '#333333')};strokeWidth=${String(width)};`,
    dashes === null ? '' : `dashed=1;dashPattern=${dashes[0].split(/\s*,\s*/u).join(' ')};`,
    look['dropShadow'] === true ? 'shadow=1;' : '',
    `opacity=${String(Math.round(numberIn(look['opacity'], 1) * 100))};`,
  ].join('');
}

/** What a page is made of: every object as a cell in its layer or its group. */
function cellsOf(objects: readonly Raw[], home: string, pictures: Pictures): XmlElement[] {
  const layerOf = (one: Raw): string => {
    const layer = textIn(one['layerId']);
    return layer === '' ? home : `layer-${layer}`;
  };
  const idOf = (one: Raw): string => `g${textIn(one['id'])}`;
  const byOrder = (all: readonly Raw[]): Raw[] =>
    all.toSorted((a, b) => numberIn(a['order']) - numberIn(b['order']));

  function lineCells(one: Raw, line: Raw, parent: string, from: Spot): XmlElement[] {
    const path: readonly unknown[] = Array.isArray(line['controlPath']) ? line['controlPath'] : [];
    const points = path.flatMap((point): Spot[] => {
      if (!Array.isArray(point)) return [];
      const [x, y] = point.map((side: unknown) => side);
      return [{ x: from.x + numberIn(x), y: from.y + numberIn(y) }];
    });
    const [first, last] = [points[0], points.at(-1)];
    if (first === undefined || last === undefined) return [];
    const constraints = rawIn(one['constraints']);
    const fastened = (side: 'start' | 'end'): Raw | undefined => {
      const constraint = rawIn(constraints[`${side}Constraint`]);
      const spot = constraint[textIn(constraint['type'])];
      return isRaw(spot) && textIn(spot['nodeId']) !== '' ? spot : undefined;
    };
    const [start, end] = [fastened('start'), fastened('end')];
    const at = (side: 'exit' | 'entry', spot: Raw | undefined): string =>
      spot === undefined
        ? ''
        : `${side}X=${String(numberIn(spot['px'], 0.5))};${side}Y=${String(numberIn(spot['py'], 0.5))};`;
    const style = [
      'html=1;',
      line['ortho'] === true ? 'edgeStyle=orthogonalEdgeStyle;' : '',
      line['interpolationType'] === 'quadratic' ? 'curved=1;' : '',
      `rounded=${numberIn(line['cornerRadius']) > 0 ? '1' : '0'};`,
      strokeStyle(line),
      headOf(numberIn(line['startArrow']), 'start'),
      headOf(numberIn(line['endArrow']), 'end'),
      at('exit', start),
      at('entry', end),
    ].join('');
    const bends = points.slice(1, -1).map((point) => pointAt(point));
    const cell = el(
      'mxCell',
      {
        id: idOf(one),
        style,
        edge: '1',
        parent,
        ...(start === undefined ? {} : { source: `g${textIn(start['nodeId'])}` }),
        ...(end === undefined ? {} : { target: `g${textIn(end['nodeId'])}` }),
      },
      [
        place({ relative: 1 }, [
          pointAt(first, 'sourcePoint'),
          pointAt(last, 'targetPoint'),
          ...(bends.length === 0 ? [] : [el('Array', { as: 'points' }, bends)]),
        ]),
      ],
    );
    const texts = listIn(one['children']).flatMap((child) => {
      const text = rawIn(rawIn(child['graphic'])['Text']);
      const html = textIn(text['html']);
      if (html === '') return [];
      const along = Math.min(1, Math.max(0, numberIn(text['lineTValue'], 0.5)));
      return [
        el(
          'mxCell',
          {
            id: idOf(child),
            value: html,
            style: 'edgeLabel;html=1;align=center;verticalAlign=middle;',
            vertex: '1',
            connectable: '0',
            parent: idOf(one),
          },
          [place({ relative: 1, x: along * 2 - 1, y: 0 })],
        ),
      ];
    });
    return [cell, ...texts];
  }

  /** `outer` is the corner of the group on the page: lines are on that, and shapes in their group. */
  function objectCells(one: Raw, parent: string, outer: Spot, depth: number): XmlElement[] {
    const graphic = rawIn(one['graphic']);
    const type = textIn(graphic['type']);
    const look = rawIn(graphic[type]);
    const [x, y] = [numberIn(one['x']), numberIn(one['y'])];
    const corner = { x: outer.x + x, y: outer.y + y };
    if (type === 'Line') return lineCells(one, look, layerOf(one), corner);
    const [width, height] = [numberIn(one['width'], 100), numberIn(one['height'], 60)];
    const children = depth < DEEPEST ? byOrder(listIn(one['children'])) : [];
    // One text is that of the shape. More of them stand each in its place
    const texts = children.filter((child) => rawIn(child['graphic'])['type'] === 'Text');
    const [only] = texts.length === 1 && type !== '' ? texts : [];
    const text = type === 'Text' ? look : rawIn(rawIn(only?.['graphic'])['Text']);
    const others = children.filter((child) => child !== only);
    const resource = pictures.get(textIn(look['embeddedResourceId'] ?? look['resourceId']));
    const url = textIn(look['url']);
    const picture = resource ?? (url.startsWith('data:image/') ? url.replace(';base64', '') : url);
    const fill = colorIn(look['fillColor']);
    const base =
      type === 'Text'
        ? 'text;html=1;whiteSpace=wrap;strokeColor=none;fillColor=none;'
        : type === 'Shape'
          ? `${gliffyStyle(textIn(look['tid']) + textIn(one['uid']))}fillColor=${fill ?? '#ffffff'};${strokeStyle(look)}`
          : type === 'Svg' || type === 'Image'
            ? `shape=image;html=1;imageAspect=0;image=${picture.replaceAll(';', '%3B')};`
            : type === ''
              ? 'group;'
              : 'rounded=0;html=1;whiteSpace=wrap;';
    const turned = numberIn(one['rotation']) % 360;
    const style = `${base}${only === undefined && type !== 'Text' ? '' : textStyle(text)}${turned === 0 ? '' : `rotation=${String(turned)};`}`;
    const cell = el(
      'mxCell',
      { id: idOf(one), value: textIn(text['html']), style, vertex: '1', parent },
      [place({ x, y, width: Math.max(1, width), height: Math.max(1, height) })],
    );
    return [cell, ...others.flatMap((child) => objectCells(child, idOf(one), corner, depth + 1))];
  }
  return byOrder(objects).flatMap((one) => objectCells(one, layerOf(one), { x: 0, y: 0 }, 0));
}

function sheetOf(scene: Raw, name: string, at: number, pictures: Pictures): XmlElement {
  const layers = listIn(scene['layers']).toSorted(
    (a, b) => numberIn(a['order']) - numberIn(b['order']),
  );
  const background = colorIn(scene['background']);
  return el('diagram', { id: `gliffy-${String(at)}`, name }, [
    el(
      'mxGraphModel',
      {
        grid: scene['gridOn'] === false ? '0' : '1',
        page: '0',
        ...(background === undefined || /^#f{3,8}$/iu.test(background) ? {} : { background }),
      },
      [
        el('root', {}, [
          el('mxCell', { id: '0' }),
          el('mxCell', { id: '1', parent: '0' }),
          ...layers.map((layer) =>
            el('mxCell', {
              id: `layer-${textIn(layer['guid'])}`,
              value: textIn(layer['name']),
              parent: '0',
              ...(layer['visible'] === false ? { visible: '0' } : {}),
              ...(layer['locked'] === true ? { style: 'locked=1;' } : {}),
            }),
          ),
          ...cellsOf(listIn(scene['objects']), '1', pictures),
        ]),
      ],
    ),
  ]);
}

/** Reads what a file of Gliffy has as JSON. Newer files have several pages, and older ones a single stage. */
export async function readGliffy(file: unknown): Promise<Diagram> {
  if (!isRaw(file)) throw new DiagramError('not a file of Gliffy');
  const pictures = picturesIn(file);
  const pages = listIn(file['pages']);
  const title = textIn(rawIn(file['metadata'])['title']);
  const scenes =
    pages.length === 0
      ? [{ scene: rawIn(file['stage']), name: title === '' ? 'Page-1' : title }]
      : pages.map((page, i) => ({
          scene: rawIn(page['scene'] ?? page['stage']),
          name: textIn(page['title']) || `Page-${String(i + 1)}`,
        }));
  const sheets = scenes.map(({ scene, name }, i) => sheetOf(scene, name, i, pictures));
  const diagram = await readDrawio(writeXml(el('mxfile', {}, sheets)));
  return { ...diagram, kept: undefined, format: 'json' };
}
