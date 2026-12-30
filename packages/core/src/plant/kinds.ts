/** The words of PlantUML for kinds of things, and what each is drawn as. */
import type { SketchNode } from '../written/sketch';

/** Has rows of fields and methods. */
const CLASSES = new Set(
  'class abstract interface enum annotation entity object map struct protocol exception record dataclass metaclass stereotype'.split(
    ' ',
  ),
);
/** Those that say in the box what they are. */
const TOLD = new Set(
  'interface enum annotation struct protocol exception record dataclass metaclass stereotype'.split(
    ' ',
  ),
);
export const isClass = (kind: string): boolean => CLASSES.has(kind);
export const toldKind = (kind: string): string | undefined => {
  if (kind === 'enum') return 'enumeration';
  return TOLD.has(kind) ? kind : undefined;
};

type Form = Pick<SketchNode, 'shape' | 'size' | 'isSmall'>;
const sign = (shape: string, width: number, height: number): Form => ({
  shape,
  size: { width, height },
  isSmall: true,
});
const FORMS: Readonly<Record<string, Form>> = {
  component: { shape: 'module' },
  interface: sign('ellipse', 20, 20),
  circle: sign('ellipse', 20, 20),
  diamond: { shape: 'rhombus', size: { width: 30, height: 30 } },
  actor: sign('person', 30, 60),
  usecase: { shape: 'ellipse' },
  node: { shape: 'cube' },
  cloud: { shape: 'cloud' },
  database: { shape: 'cylinder' },
  folder: { shape: 'folder' },
  package: { shape: 'folder' },
  frame: { shape: 'umlFrame' },
  card: { shape: 'roundedRectangle' },
  storage: { shape: 'terminator' },
  person: { shape: 'roundedRectangle' },
  artifact: { shape: 'document' },
  file: { shape: 'note' },
  queue: { shape: 'dataStorage' },
  hexagon: { shape: 'hexagon' },
  process: { shape: 'step' },
  boundary: sign('umlBoundary', 60, 40),
  control: sign('umlControl', 40, 46),
  entity: sign('umlEntity', 40, 40),
  collections: { shape: 'multiDocument' },
  label: { shape: 'text' },
  port: sign('rectangle', 14, 14),
  portin: sign('rectangle', 14, 14),
  portout: sign('rectangle', 14, 14),
};
const BOX: Form = { shape: 'rectangle' };
export const formOf = (kind: string): Form => FORMS[kind] ?? BOX;

/** Words that can hold others in `{ … }`. */
export const HOLDERS =
  'package|namespace|node|folder|frame|cloud|database|rectangle|component|card|storage|queue|stack|artifact|hexagon|file|agent|process|action|usecase|person';
export const KINDS = `abstract class|${[...CLASSES].join('|')}|${HOLDERS}|actor|circle|diamond|boundary|control|collections|label|port|portin|portout`;
