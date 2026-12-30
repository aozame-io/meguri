/** All that reads and writes the designs. Loaded by `later.ts`. */
import { dynamoSpeech } from '../dynamo/speech';
import { mongoSpeech } from '../mongo/speech';
import type { DesignName } from './known';
import type { Speech } from './speech';

export { cardsIn } from './cards';
export { withLines } from './lines';
export { addDesignCard, addDesignRow, cardOf, writeDesignRow } from './rows';
export { designThings, scribedDesign } from './text';
export const SPEECHES: Readonly<Record<DesignName, Speech>> = {
  dynamo: dynamoSpeech,
  mongo: mongoSpeech,
};
