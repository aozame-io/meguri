/** Tells a design for DynamoDB from all else. What it says is read by the other files here, which are loaded with the first one. */
import { DYNAMO_MEANINGS } from '../about';
import { isRaw, rawIn, type Raw } from '../loose';
import type { Page, Thing } from '../model';

export const isDynamo = ({ means }: Thing): boolean =>
  DYNAMO_MEANINGS.some((one) => one === means?.as);
export const hasDynamo = ({ things }: Pick<Page, 'things'>): boolean => things.some(isDynamo);

/** Whether a text is a design in our own words: it begins with `dynamodb`. */
export const isDesign = (text: string): boolean => /^\s*dynamodb[^\S\n]*(?:\n|$)/iu.test(text);

const isTable = (value: unknown): boolean => isRaw(value) && Array.isArray(value['KeySchema']);
/**
 * Whether JSON tells tables of DynamoDB: a template of CloudFormation, what `aws dynamodb create-table` takes, or what
 * `describe-table` gives.
 */
export const isDynamoFile = (file: unknown): file is Raw =>
  isRaw(file) &&
  (isTable(file) ||
    isTable(file['Table']) ||
    Object.values(rawIn(file['Resources'])).some((one) =>
      /^AWS::DynamoDB::(?:Global)?Table$/u.test(String(rawIn(one)['Type'])),
    ));
/** Whether a text may be such JSON, before all of it is read. */
export const mayBeDynamoFile = (text: string): boolean =>
  text.trimStart().startsWith('{') && /"KeySchema"|"AWS::DynamoDB::/u.test(text);
