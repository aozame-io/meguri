/** The icons of AWS in `.drawio` files: which of them get the logo, and that a file stays as it is. */
import { afterEach, beforeEach, expect, test } from 'bun:test';

import {
  drawSvg,
  readDiagram,
  readDrawio,
  writeDiagram,
  writeDrawio,
  type Diagram,
  type Shape,
} from '@meguri-dev/core';

import { forgetLogos, isNamed, knowLogos, logoed } from '../../core/src/logos';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { aws } from '../src/index';

const parts = await aws.read('en');
beforeEach(() => knowLogos(parts));
afterEach(forgetLogos);

const BOX = 'x="0" y="0" width="78" height="78"';
const read = (style: string): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('a', 'One', style, BOX))));
function shapeIn({ pages }: Diagram): Shape {
  const found = pages[0]?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
}
const tile = (name: string, color: string, more = 'strokeColor=#ffffff;'): string =>
  `html=1;fillColor=${color};${more}shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${name};`;
const sign = (name: string, color: string): string =>
  `html=1;fillColor=${color};strokeColor=none;shape=mxgraph.aws4.${name};`;
const group = (name: string, color: string, shape = 'group'): string =>
  `html=1;fillColor=none;strokeColor=${color};shape=mxgraph.aws4.${shape};grIcon=mxgraph.aws4.group_${name};`;
const imageOf = (id: string): string | undefined => {
  const part = parts.find((one) => one.id === id);
  return part?.kind === 'plan' ? undefined : part?.image;
};

test.each([
  [tile('s3', '#7AA116'), 'simple-storage-service'],
  [tile('ec2', '#ed7100'), 'ec2'],
  [tile('lambda', '#ED7100'), 'lambda'],
  [tile('vpc', '#8C4FFF'), 'virtual-private-cloud'],
  [tile('identity_and_access_management', '#DD344C'), 'identity-and-access-management'],
  [tile('sagemaker', '#01A88D'), 'sagemaker-ai'],
  [tile('cloudwatch_2', '#E7157B'), 'cloudwatch'],
  [tile('elastic_file_system', '#7AA116'), 'efs'],
  // None of our own pictures is for this one
  [tile('braket', '#C925D1'), undefined],
  [tile('braket', '#ED7100'), 'braket'],
  [
    sign('application_load_balancer', '#8C4FFF'),
    'elastic-load-balancing-application-load-balancer',
  ],
  [sign('nat_gateway', '#8C4FFF'), 'vpc-nat-gateway'],
  [sign('bucket', '#7AA116'), 'simple-storage-service-bucket'],
  [sign('lambda_function', '#ED7100'), 'lambda-lambda-function'],
  [sign('topic', '#E7157B'), 'simple-notification-service-topic'],
  [sign('instance2', '#ED7100'), 'ec2-instance'],
  // As they were in earlier years
  [tile('rds', '#3334B9', 'gradientColor=#4D72F3;strokeColor=#ffffff;'), 'rds'],
  [sign('users', '#232F3E'), 'users'],
])('%s is drawn with the logo %s', async (style, id) => {
  const diagram = await read(style);
  const shape = shapeIn(diagram);
  const drawn = logoed(shape);
  if (id === undefined) {
    expect(drawn).toBe(shape);
    return;
  }
  expect(drawn.shape).toBe('image');
  expect(drawn.image === imageOf(id)).toBe(true);
  expect(drawn.look.stroke).toBeUndefined();
  // The same one each time, or it would be drawn anew all the time
  expect(logoed(shape)).toBe(drawn);
  expect(drawSvg(diagram)).toContain(imageOf(id) ?? '?');
  // It is only drawn so: the shape and the file do not have it
  expect(shape.image).toBeUndefined();
  expect(writeDrawio(diagram)).toContain(style);
  expect(writeDrawio(diagram)).not.toContain('data:image');
});

test.each([
  ['a color that someone chose', tile('lambda', '#ff0000')],
  ['the color of another service', tile('lambda', '#7AA116')],
  ['another line', tile('lambda', '#ED7100', 'strokeColor=#ff0000;')],
  ['another gradient', tile('lambda', '#ED7100', 'gradientColor=#00ff00;')],
  ['a drawing by hand', `${tile('lambda', '#ED7100')}sketch=1;`],
  ['being turned over', `${tile('lambda', '#ED7100')}flipH=1;`],
  ['a name without a logo', tile('quicksight', '#8C4FFF')],
  ['a name that could mean several', sign('rule', '#E7157B')],
  ['the icons of earlier years', 'shape=mxgraph.aws3.lambda;fillColor=#F58534;'],
  ['another cloud', 'shape=mxgraph.gcp2.cloud_run;fillColor=#ED7100;'],
])('with %s it keeps our own picture', async (_, style) => {
  const diagram = await read(style);
  expect(logoed(shapeIn(diagram))).toBe(shapeIn(diagram));
  expect(drawSvg(diagram)).not.toContain('data:image');
});

test('a logo that gets another color or form in the editor becomes our own picture', async () => {
  const shape = shapeIn(await read(tile('lambda', '#ED7100')));
  const { look } = shape;
  const changes: Partial<Shape>[] = [
    { look: { ...look, fill: '#123456' } },
    { look: { ...look, stroke: '#123456' } },
    { look: { ...look, fill: undefined } },
    { shape: 'ellipse' },
    { image: 'data:image/png;base64,AAAA' },
  ];
  changes.forEach((change) => {
    const changed = { ...shape, ...change };
    expect(logoed(changed)).toBe(changed);
  });
  // Where it is, how large, and what is written below are nothing that is done to the logo
  const moved = { ...shape, box: { x: 5, y: 5, width: 40, height: 40 }, rotation: 90 };
  expect(logoed(moved)).toMatchObject({ shape: 'image', box: moved.box, rotation: 90 });
});

test.each([
  ['aws_cloud_alt', '#232F3E', 'frame-cloud'],
  ['vpc2', '#8C4FFF', 'frame-vpc'],
  // Both have the same name, and only the color tells them apart
  ['security_group', '#7AA116', 'frame-public'],
  ['security_group', '#00A4A6', 'frame-private'],
  ['security_group', '#248814', 'frame-public'],
])('the group %s in %s has the picture of %s in its corner', async (name, color, id) => {
  const diagram = await read(group(name, color));
  const drawn = logoed(shapeIn(diagram));
  expect(drawn.image === imageOf(id)).toBe(true);
  expect(drawn.small).toMatchObject({ align: 'left', valign: 'top', room: 0 });
  // The edge is no part of the picture, and stays
  expect(drawn.look).toBe(shapeIn(diagram).look);
  expect(writeDrawio(diagram)).not.toContain('data:image');
});
test('the picture of an Auto Scaling group is in the middle of its edge', async () => {
  const diagram = await read(group('auto_scaling_group', '#D86613', 'groupCenter'));
  expect(logoed(shapeIn(diagram)).small?.align).toBe('center');
});
test('a group in a color of its own has no picture', async () => {
  const shape = shapeIn(await read(group('vpc2', '#ff0000')));
  expect(logoed(shape)).toBe(shape);
});

test('dark signs have a plate behind them, which stays white on dark paper', async () => {
  const diagram = await read(sign('users', '#232F3D'));
  expect(logoed(shapeIn(diagram)).look.fill).toBe('#ffffff');
  expect(drawSvg(diagram, { theme: 'dark' })).toContain('fill="#ffffff"');
});

test('the logos come back after the drawing was saved as a file of our own', async () => {
  const diagram = await read(tile('s3', '#7AA116'));
  const text = writeDiagram(diagram);
  expect(text).not.toContain('data:image');
  expect(drawSvg(await readDiagram(text))).toBe(drawSvg(diagram));
});

test('a set is asked for by the names in a drawing', async () => {
  const { pages } = await read(tile('s3', '#7AA116'));
  const things = pages[0]?.things ?? [];
  expect(isNamed(things, aws.inFiles)).toBe(true);
  expect(isNamed(things, 'mxgraph.gcp')).toBe(false);
  expect(isNamed(things, undefined)).toBe(false);
});

test('each name with one color stands for one logo', () => {
  const seen = parts.flatMap(({ id, inFiles }) =>
    (inFiles?.names ?? []).map((name) => ({ id, name, colors: inFiles?.colors ?? [] })),
  );
  expect(seen.length).toBeGreaterThan(900);
  expect(seen.every(({ name }) => /^mxgraph\.aws4\.[a-z\d_]+$/u.test(name))).toBe(true);
  const byName = Map.groupBy(seen, ({ name }) => name);
  const several = [...byName].filter(([, those]) => {
    const colors = those.flatMap((one) => one.colors);
    return new Set(colors).size !== colors.length;
  });
  expect(several).toEqual([]);
});
