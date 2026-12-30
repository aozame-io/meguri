/** Asks what a text became. */
import { DiagramError } from '../src/file/error';
import { plain, type Line, type Shape, type Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';

const things = (text: string): readonly Thing[] => diagramFromText(text).pages[0]?.things ?? [];
export const shapes = (text: string): Shape[] =>
  things(text).filter((thing): thing is Shape => thing.kind === 'shape');
export const lines = (text: string): Line[] =>
  things(text).filter((thing): thing is Line => thing.kind === 'line');
/** `from text to`, by the texts of the shapes. */
export function joins(text: string): string[] {
  const all = things(text);
  const said = (id: string | undefined): string => {
    const thing = all.find((one) => one.id === id);
    return thing === undefined ? '?' : plain(thing.text);
  };
  return all.flatMap((thing) =>
    thing.kind === 'line'
      ? [`${said(thing.from.thing)} [${plain(thing.text)}] ${said(thing.to.thing)}`]
      : [],
  );
}
export const forms = (text: string): string[] =>
  shapes(text).map((one) => `${one.shape} ${plain(one.text)}`);
export const failing = (text: string): DiagramError => {
  try {
    diagramFromText(text);
  } catch (error) {
    if (error instanceof DiagramError) return error;
  }
  throw new Error('it was read');
};

/** A text of PlantUML. */
export const uml = (text: string): string => `@startuml\n${text}\n@enduml\n`;
/** The shape with this text. */
export function named(all: readonly Shape[], text: string): Shape {
  const found = all.find((shape) => plain(shape.text) === text);
  if (found === undefined) throw new Error(`no shape says ${text}`);
  return found;
}
