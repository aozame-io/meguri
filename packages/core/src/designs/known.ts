/** Tells a design for DynamoDB or MongoDB from all else. What it says is read by the files that are loaded with `all.ts`. */
import { DESIGN_MEANINGS } from '../about';
import { isRaw, listIn, rawIn } from '../loose';
import type { Page, Thing } from '../model';

export type DesignName = keyof typeof DESIGN_MEANINGS;
const ALL = Object.values(DESIGN_MEANINGS).flat();
const isOf = (all: readonly string[], { means }: Thing): boolean =>
  means !== undefined && all.includes(means.as);

export const isDesigned = (thing: Thing): boolean => isOf(ALL, thing);
export const hasDesign = ({ things }: Pick<Page, 'things'>): boolean => things.some(isDesigned);
/** The databases that a page has a design for. */
export const designsOn = ({ things }: Pick<Page, 'things'>): DesignName[] =>
  (['dynamo', 'mongo'] as const).filter((name) =>
    things.some((thing) => isOf(DESIGN_MEANINGS[name], thing)),
  );

/** Whether a text is a design in our own words: its first line is the name of the database. */
export function designNameOf(text: string): DesignName | undefined {
  const name = /^\s*(?<name>dynamo|mongo)db[^\S\n]*(?:\n|$)/iu.exec(text)?.groups?.['name'];
  return name === undefined ? undefined : name.toLowerCase() === 'mongo' ? 'mongo' : 'dynamo';
}
export const isDesign = (text: string): boolean => designNameOf(text) !== undefined;

const isTable = (value: unknown): boolean => isRaw(value) && Array.isArray(value['KeySchema']);
/**
 * Whether JSON tells tables of DynamoDB: a template of CloudFormation, what `aws dynamodb create-table` takes, or what
 * `describe-table` gives.
 */
export const isDynamoFile = (file: unknown): boolean =>
  isRaw(file) &&
  (isTable(file) ||
    isTable(file['Table']) ||
    Object.values(rawIn(file['Resources'])).some((one) =>
      /^AWS::DynamoDB::(?:Global)?Table$/u.test(String(rawIn(one)['Type'])),
    ));
const isCollection = (value: unknown): boolean =>
  isRaw(value) &&
  (value['type'] === 'collection' || value['type'] === 'timeseries') &&
  Array.isArray(value['indexes']);
/**
 * Whether JSON tells collections of MongoDB: a `.metadata.json` of `mongodump`, or a list of what `getCollectionInfos` gives,
 * each with its `indexes`.
 */
export const isMongoFile = (file: unknown): boolean =>
  isCollection(file) || (listIn(file)?.some(isCollection) ?? false);
export const isDesignFile = (file: unknown): boolean => isDynamoFile(file) || isMongoFile(file);
/** Whether a text may be such JSON, before all of it is read. */
export const mayBeDesignFile = (text: string): boolean =>
  /^\s*[[{]/u.test(text) &&
  /"KeySchema"|"AWS::DynamoDB::|"type"\s*:\s*"(?:collection|timeseries)"/u.test(text);
