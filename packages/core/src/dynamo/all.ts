/** All that reads and writes a design for DynamoDB. Loaded by `later.ts`. */
export { answerLabel, withAnswers } from './answers';
export { cardsIn, designIn } from './cards';
export { COSTS, dynamoProblemsIn } from './checks';
export { toldByJsonText } from './json';
export { answerTo } from './plan';
export { addDynamoCard, addDynamoRow, cardOf, firstAsk, writeDynamoRow } from './rows';
export { designThings, scribedDesign } from './text';
export { cloudFormationOf, createTableOf, dynamoSheet } from './write';
