/** The logos of AWS: that they are unchanged, that each can be found, and that the groups and the plans hold together. */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

import {
  drawSvg,
  readDiagram,
  readDrawio,
  type SetPart,
  type SetPlan,
  writeDiagram,
  writeDrawio,
} from '@meguri-dev/core';

import { partThings } from '../../core/src/iconSet';
import { drawnBy } from '../../core/src/templates/drawnAlone';
import { thingId } from '../../core/tests/ids';
import { areSetsFirst, partsFor, shapesFor } from '../../meguri/src/offered';
import { wordsOf } from '../../meguri/src/words';
import source from '../icons/aws-icons-mermaid.json' with { type: 'json' };
import { aws } from '../src/index';
import { USES } from '../src/uses';
import { nameFor } from '../update';

const [parts = [], ja = [], zh = []] = await Promise.all(
  ['en', 'ja-JP', 'zh-Hans'].map((locale) => aws.read(locale)),
);
const plans = parts.filter((part): part is SetPlan => part.kind === 'plan');
const drawn = (part: SetPart) => drawnBy(part.name, (home) => partThings(part, parts, home));

test('the files of AWS are the ones that it gives out: the license allows no changed ones', async () => {
  const hashOf = async (file: string): Promise<string> =>
    new Bun.CryptoHasher('sha256')
      .update(await Bun.file(join(import.meta.dir, '../icons', file)).bytes())
      .digest('hex');
  expect(await hashOf('aws-icons-mermaid.json')).toBe(
    '36bff63d2b9f5f94021543a0f0e3b2ed845062a1953eb9038dbf23651fd47111',
  );
  expect(await hashOf('LICENSE')).toBe(
    '79bb313f94c809be6a35b624b7e58c9480335bbb54c8d9b1546d1333481a9fac',
  );
  expect(source.info.license.spdx).toBe('CC-BY-ND-2.0');
  const said = await Bun.file(join(import.meta.dir, '../icons/README.md')).text();
  expect(said).toContain(`release ${source.info.version}`);
  expect(aws.credit?.text).toContain('CC BY-ND 2.0');
});

test('every icon is in the list once, with the picture as it was drawn', () => {
  const icons = parts.filter((part) => part.kind === 'icon');
  // What only stands in the corner of a group is no icon
  const { Groups: _, ...kinds } = source.categories;
  expect(icons.map(({ id }) => id).toSorted()).toEqual(Object.values(kinds).flat().toSorted());
  const bodies: Readonly<Record<string, { body: string }>> = source.icons;
  const changed = icons.filter(
    ({ id, image }) =>
      !atob(image.replace('data:image/svg+xml;base64,', '')).includes(bodies[id]?.body ?? '?'),
  );
  expect(changed).toEqual([]);
});

test('no two parts have the same id, and no two of a group the same name', () => {
  expect(new Set(parts.map(({ id }) => id)).size).toBe(parts.length);
  const names = parts.map(({ group, name }) => `${group}: ${name}`);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});

test('it has the same parts in every language, with groups in its words', () => {
  const ids = parts.map(({ id }) => id);
  expect(ja.map(({ id }) => id)).toEqual(ids);
  expect(zh.map(({ id }) => id)).toEqual(ids);
  expect(ja[0]).toMatchObject({ name: 'AWS クラウド', group: '囲み' });
  expect(zh[0]).toMatchObject({ name: 'AWS 云', group: '分组框' });
  // Services are called the same everywhere
  expect(ja.find(({ id }) => id === 'lambda')?.name).toBe('AWS Lambda');
});

test.each([
  ['s3', 'Amazon S3'],
  ['Simple Storage Service', 'Amazon S3'],
  ['ec2', 'Amazon EC2'],
  ['rds', 'Amazon RDS'],
  ['sqs', 'Amazon SQS'],
  ['alb', 'Elastic Load Balancing'],
  ['ロードバランサー', 'Elastic Load Balancing'],
  ['iam', 'AWS IAM'],
  ['ダッシュボード', 'Amazon Quick'],
  ['缓存', 'Amazon ElastiCache'],
  ['vpc', 'VPC'],
  ['セキュリティグループ', 'Security group'],
  ['可用区', 'Availability Zone'],
])('“%s” finds “%s” first', (wanted, name) => {
  expect(partsFor(wanted, parts)[0]?.name).toBe(name);
});

test.each([
  // Names of services: ours are only used for them
  ['s3', 'en', true],
  ['s3', 'ja', true],
  ['lambda', 'ja', true],
  ['lamb', 'en', true],
  ['EC2', 'zh', true],
  ['vpc', 'en', true],
  ['dynamodb', 'en', true],
  // Shapes of ours that are called so
  ['user', 'en', false],
  ['queue', 'en', false],
  ['database', 'en', false],
  ['データベース', 'ja', false],
  ['rectangle', 'ja', false],
  ['四角', 'ja', false],
  ['矩形', 'zh', false],
])('looking for “%s” in %s, the logos stand first: %p', (wanted, locale, isFirst) => {
  const words = wordsOf(locale, undefined);
  const known = { en: parts, ja, zh }[locale] ?? parts;
  const seen = { found: shapesFor(wanted, words), parts: partsFor(wanted, known) };
  expect(areSetsFirst(wanted, seen, words)).toBe(isFirst);
});

test('the words to find a service by belong to one that is there', () => {
  const ids = new Set(parts.map(({ id }) => id));
  expect(Object.keys(USES).filter((key) => !ids.has(key))).toEqual([]);
});

test('every group has its picture, but for those that AWS draws without one', () => {
  const bare = parts.flatMap((part) =>
    part.kind === 'frame' && part.image === undefined ? [part.name] : [],
  );
  expect(bare).toEqual(['Availability Zone', 'Security group', 'Group']);
});

test.each(plans.map((plan) => [plan.name, plan] as const))('“%s” is whole', (_, plan) => {
  const things = partThings(plan, parts, { layer: thingId('layer'), route: 'around' });
  expect(things).toHaveLength(plan.things.length + plan.lines.length);
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  things.forEach((thing) => {
    const home = byId.get(thingId(thing.parent ?? ''));
    if (thing.kind !== 'shape' || home?.kind !== 'shape') return;
    // Below the title of its frame, and within its edges
    const { x, y, width, height } = thing.box;
    expect(x).toBeGreaterThanOrEqual(20);
    expect(y).toBeGreaterThanOrEqual(40);
    expect(x + width).toBeLessThanOrEqual(home.box.width - 20);
    expect(y + height).toBeLessThanOrEqual(home.box.height - 20);
  });
  expect(drawSvg(drawn(plan))).toContain('data:image/svg+xml');
});

test('a plan looks the same after both kinds of files, also on dark paper', async () => {
  const [plan] = plans;
  if (plan === undefined) throw new Error('no plan');
  const diagram = drawn(plan);
  const [own, other] = [
    await readDiagram(writeDiagram(diagram)),
    await readDrawio(writeDrawio(diagram)),
  ];
  (['light', 'dark'] as const).forEach((theme) => {
    const svg = drawSvg(diagram, { theme });
    expect(drawSvg(own, { theme }) === svg).toBe(true);
    expect(drawSvg(other, { theme }) === svg).toBe(true);
  });
});

test('the name of a file becomes the name of a service', () => {
  expect(nameFor('Arch_Amazon-Simple-Storage-Service_48.png')).toBe('Amazon S3');
  expect(nameFor('Res_Amazon-Simple-Storage-Service_Bucket_48.svg')).toBe('Amazon S3: Bucket');
  expect(nameFor('Arch-Category_Analytics_48.png')).toBe('Analytics');
  expect(nameFor('Arch_AWS-Marketplace_Light_48.png')).toBe('AWS Marketplace');
  expect(nameFor('Arch_AWS-Site-to-Site-VPN_48.png')).toBe('AWS Site-to-Site VPN');
});
