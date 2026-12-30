import { NO_THING } from '../brands';
/**
 * Tables of DynamoDB from JSON: a template of CloudFormation, what `aws dynamodb create-table` takes, or what
 * `describe-table` gives. They are told in our own text; nobody is asked, and nothing is sent.
 */
import { isRaw, jsonIn, listIn, rawIn, rawsIn, textIn, type Raw } from '../loose';
import { indexOf } from './design';
import { isDynamoFile } from './known';

/** What says nothing about the design, but only how AWS keeps it or what it gives back. */
const ABOUT = new Set([
  'TableName',
  'KeySchema',
  'AttributeDefinitions',
  'GlobalSecondaryIndexes',
  'LocalSecondaryIndexes',
  'BillingMode',
  'BillingModeSummary',
  'ProvisionedThroughput',
  'OnDemandThroughput',
  'WarmThroughput',
  'TableStatus',
  'TableArn',
  'TableId',
  'TableSizeBytes',
  'ItemCount',
  'CreationDateTime',
  'DeletionProtectionEnabled',
]);
type Told = { readonly text: string; readonly left: ReadonlyMap<string, number> };

/** The tables in it, each with the name that the template has for it. */
function tablesIn(file: Raw): { readonly name: string; readonly table: Raw }[] {
  if (isRaw(file['Table'])) return [{ name: 'Table', table: file['Table'] }];
  if (listIn(file['KeySchema']) !== undefined) return [{ name: 'Table', table: file }];
  return Object.entries(rawIn(file['Resources'])).flatMap(([name, value]) => {
    const resource = rawIn(value);
    return /^AWS::DynamoDB::(?:Global)?Table$/u.test(textIn(resource['Type']) ?? '')
      ? [{ name, table: rawIn(resource['Properties']) }]
      : [];
  });
}

const projected = (index: Raw): string => {
  const projection = rawIn(index['Projection']);
  const type = textIn(projection['ProjectionType']);
  const names = (listIn(projection['NonKeyAttributes']) ?? []).flatMap((one) => textIn(one) ?? []);
  if (type === 'KEYS_ONLY') return ' (KEYS_ONLY)';
  return type === 'INCLUDE' ? ` (INCLUDE ${names.join(', ')})` : '';
};

function toldByJson(file: Raw): Told {
  const left = new Map<string, number>();
  const leave = (what: string): void => {
    left.set(what, (left.get(what) ?? 0) + 1);
  };
  const cards = tablesIn(file).map(({ name, table }) => {
    const types = new Map(
      rawsIn(table['AttributeDefinitions']).map((one) => [
        textIn(one['AttributeName']),
        textIn(one['AttributeType']),
      ]),
    );
    /** `PK, SK` or `tenant + region, createdAt: N`. */
    const keysOf = (from: Raw): string => {
      const parts = rawsIn(from['KeySchema']);
      const ofType = (type: string): string =>
        parts
          .filter((one) => one['KeyType'] === type)
          .map((one) => {
            const attribute = textIn(one['AttributeName']) ?? '';
            const kind = types.get(attribute) ?? 'S';
            return kind === 'S' ? attribute : `${attribute}: ${kind}`;
          })
          .join(' + ');
      return [ofType('HASH'), ofType('RANGE')].filter((part) => part !== '').join(', ');
    };
    const rows = [
      `key: ${keysOf(table)}`,
      ...(['GlobalSecondaryIndexes', 'LocalSecondaryIndexes'] as const).flatMap((kind) =>
        rawsIn(table[kind]).map(
          (one) =>
            `${kind === 'LocalSecondaryIndexes' ? 'local ' : ''}${textIn(one['IndexName']) ?? '?'}: ${keysOf(one)}${projected(one)}`,
        ),
      ),
    ];
    // A name that is made of others, or one with our own signs in it, cannot stand in a row
    const read = rows.filter((row) => {
      const isRead = indexOf({ id: NO_THING, text: row }) !== undefined;
      if (!isRead) leave('KeySchema');
      return isRead;
    });
    Object.keys(table).forEach((property) => {
      if (!ABOUT.has(property)) leave(property);
    });
    return [`table ${textIn(table['TableName']) ?? name}`, ...read.map((row) => `  ${row}`)].join(
      '\n',
    );
  });
  const others = Object.keys(rawIn(file['Resources'])).length - cards.length;
  if (others > 0 && isRaw(file['Resources'])) left.set('Resources', others);
  return { text: `${['dynamodb', 'reads', ...cards].join('\n\n')}\n`, left };
}
/** The same for a text, when it is such JSON. */
export function toldByJsonText(text: string): Told | undefined {
  const file = jsonIn(text);
  return isDynamoFile(file) ? toldByJson(file) : undefined;
}
