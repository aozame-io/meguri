/** A diagram made from a text at once, by who has all of the readers with it. */
import { NO_THING } from '../brands';
import type { Measure } from '../draw/text';
import { drizzleSpeech } from '../drizzle/drizzleSpeech';
import { keepDrizzle } from '../drizzle/later';
import {
  designIn,
  designThings,
  dynamoProblemsIn,
  scribedDesign,
  toldByJsonText,
  withAnswers,
} from '../dynamo/all';
import { answered, asDesign, keepDynamo } from '../dynamo/later';
import { newPage, type Diagram } from '../model';
import { LATE } from '../more/kinds';
import { keepLate } from '../more/later';
import { keepPlant } from '../plant/later';
import { plantThings } from '../plant/plant';
import { writtenThings } from './written';

export type FromTextOptions = {
  /** The name of the page. */
  name?: string | undefined;
  /** How wide a text is. Left out, it is guessed, as on a server. */
  measure?: Measure | undefined;
};
/**
 * A diagram from a text: a flowchart, state, class, entity relationship or sequence diagram, a mind map, a Gantt chart or a C4 diagram of Mermaid, a diagram of PlantUML, `CREATE TABLE` of SQL, a schema of Drizzle, a table with commas (CSV), or a list with steps or arrows (`a -> b`).
 * Throws a `DiagramError` with the line that cannot be read.
 */
export function diagramFromText(text: string, options: FromTextOptions = {}): Diagram {
  keepPlant(plantThings);
  keepDynamo({
    designIn,
    designThings,
    dynamoProblemsIn,
    scribedDesign,
    toldByJsonText,
    withAnswers,
  });
  keepLate(LATE);
  keepDrizzle(drizzleSpeech);
  const page = newPage(options.name ?? 'Page-1');
  const things = writtenThings(asDesign(text), {
    layer: page.things[0]?.id ?? NO_THING,
    route: 'around',
    measure: options.measure,
  });
  const whole = answered({ ...page, things: [...page.things, ...things] });
  return { pages: [whole], kept: undefined };
}
