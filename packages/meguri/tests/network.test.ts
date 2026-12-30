/** The devices of a network and the parts of a cloud: what files say of them, and what is drawn. */
import { expect, test } from 'bun:test';

import { Color, sure } from '../../core/src/brands';
import { drawSvg } from '../../core/src/draw/svg';
import { sizeOf } from '../../core/src/editor/newShapes';
import { CLOUD_STYLES } from '../../core/src/file/cloudNames';
import { styleOfNew } from '../../core/src/file/names';
import { NETWORK_STYLES } from '../../core/src/file/networkNames';
import { readDrawio } from '../../core/src/file/read';
import { writeDrawio } from '../../core/src/file/write';
import type { Diagram, Shape } from '../../core/src/model';
import { formOf } from '../../core/src/shapes/forms';
import { DEVICES } from '../../core/src/shapes/networkForms';
import { flattened } from '../../core/src/shapes/path';
import { cells, fileOf, vertex } from '../../core/tests/samples';
import { OFFERED } from '../src/offered';

const BOX = 'x="0" y="0" width="100" height="80"';
const read = (style: string): Promise<Diagram> =>
  readDrawio(fileOf(cells(vertex('a', 'One', style, BOX))));
function shapeIn({ pages }: Diagram): Shape {
  const found = pages[0]?.things.find(({ id }) => id === 'a');
  if (found?.kind !== 'shape') throw new Error('no shape');
  return found;
}
const NAMES = Object.keys(DEVICES);

test('every device is in the list, and has a name to be written with', () => {
  const kinds = new Set(['network', 'cloud', 'cluster']);
  const offered = OFFERED.flatMap(([kind, shapes]) => (kinds.has(kind) ? shapes : []));
  expect(offered.toSorted()).toEqual(NAMES.toSorted());
  expect(Object.keys({ ...NETWORK_STYLES, ...CLOUD_STYLES }).toSorted()).toEqual(NAMES.toSorted());
});
test.each(NAMES)('%s is read again from the style it is written with', async (name) => {
  expect(shapeIn(await read(styleOfNew(name))).shape).toBe(name);
});
test.each(NAMES)('%s stays in its box', (name) => {
  const { width, height } = sizeOf(name);
  const form = formOf(name);
  const paths = [
    form.outline(width, height, {}),
    ...(form.on?.(width, height, {}) ?? []).map(({ path }) => path),
  ];
  // A curve may reach a little further than the box, but not so far that it is seen
  paths.flatMap(flattened).forEach(({ x, y }) => {
    expect(x).toBeGreaterThanOrEqual(-1);
    expect(x).toBeLessThanOrEqual(width + 1);
    expect(y).toBeGreaterThanOrEqual(-1);
    expect(y).toBeLessThanOrEqual(height + 1);
  });
});
test('every device looks different', async () => {
  const seen = await Promise.all(NAMES.map(async (name) => drawSvg(await read(styleOfNew(name)))));
  expect(new Set(seen).size).toBe(NAMES.length);
});

test.each([
  ['shape=mxgraph.networks.user_female;', 'netUser'],
  ['shape=mxgraph.networks.wireless_modem;', 'netWireless'],
  ['shape=mxgraph.networks.cloud;', 'cloud'],
  ['shape=mxgraph.networks2.icon;network2Icon=mxgraph.networks2.router;', 'netRouter'],
  ['shape=mxgraph.networks2.icon;network2Icon=mxgraph.networks2.cctv;', 'netCamera'],
])('%s of a file is drawn as %s, and written as it was', async (style, name) => {
  const diagram = await read(style);
  expect(shapeIn(diagram).shape).toBe(name);
  expect(writeDrawio(diagram)).toContain(style);
});
const LOOKS = 'fillColor=#ED7100;strokeColor=#ffffff;';
const aws = (name: string): string =>
  `${LOOKS}shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${name};`;
const azure = (path: string): string => `image;html=1;image=img/lib/azure2/${path}.svg;`;
test.each([
  [aws('lambda'), 'cloudFunction'],
  [aws('s3'), 'cloudBucket'],
  [aws('dynamodb'), 'cylinder'],
  [aws('elastic_load_balancing'), 'netLoadBalancer'],
  [aws('api_gateway'), 'cloudApi'],
  [aws('elastic_kubernetes_service'), 'cloudCluster'],
  ['shape=mxgraph.aws4.internet_gateway;fillColor=#8C4FFF;strokeColor=none;', 'cloudGateway'],
  ['shape=mxgraph.aws3.sqs;', 'cloudQueue'],
  ['shape=mxgraph.aws4.productIcon;prIcon=mxgraph.aws4.cloudfront;', 'cloudCdn'],
  [azure('compute/Virtual_Machine'), 'cloudMachine'],
  [azure('compute/Function_Apps'), 'cloudFunction'],
  [azure('databases/Azure_Cosmos_DB'), 'cylinder'],
  [azure('security/Key_Vaults'), 'cloudVault'],
  ['shape=mxgraph.gcp2.hexIcon;prIcon=compute_engine;', 'cloudMachine'],
  ['shape=mxgraph.gcp2.cloud_pubsub;', 'cloudTopic'],
  ['shape=mxgraph.gcpicons.bigquery;', 'cloudWarehouse'],
  ['shape=mxgraph.kubernetes.icon;prIcon=pod;', 'kubePod'],
  ['shape=mxgraph.kubernetes.icon2;kubernetesLabel=1;prIcon=svc;', 'kubeService'],
])('the icon of %s is drawn as %s, and written as it was', async (style, name) => {
  const diagram = await read(style);
  const { shape, look } = shapeIn(diagram);
  expect(shape).toBe(name);
  // Whatever the icon had: ours is made of lines, and has to be seen on white
  expect(look.stroke).toBe('#3b5b8c');
  expect(look.fill).toMatch(/^#/u);
  expect(writeDrawio(diagram)).toContain(style);
});
test.each([
  'shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_vpc;fillColor=none;strokeColor=#248814;',
  `${LOOKS}shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.braket;`,
  'shape=mxgraph.kubernetes.icon;prIcon=constructor;',
  'shape=mxgraph.aws4.resourceIcon;',
])('%s has no picture of ours: a rectangle in its own colors', async (style) => {
  const diagram = await read(style);
  const { shape, look } = shapeIn(diagram);
  expect(formOf(shape)).toBe(formOf('rectangle'));
  expect(look.stroke).toBe(
    sure(Color, /strokeColor=(?<color>#\w+)/u.exec(style)?.groups?.['color'] ?? '#000000'),
  );
  expect(writeDrawio(diagram)).toContain(style);
});
test('a picture of its own stays one, whatever its name', async () => {
  const style = 'shape=image;image=data:image/png,iVBORw0KGgo=;';
  expect(shapeIn(await read(style)).shape).toBe('image');
  expect(shapeIn(await read('shape=image;image=https://example.com/lambda.svg;')).shape).toBe(
    'image',
  );
});
test('the icon of a cloud can become another shape, and get another color', async () => {
  const diagram = await read(aws('lambda'));
  const changed = (change: Partial<Shape>): Diagram => ({
    ...diagram,
    pages: diagram.pages.map((page) => ({
      ...page,
      things: page.things.map((thing) =>
        thing.kind === 'shape' ? { ...thing, ...change } : thing,
      ),
    })),
  });
  const again = async (change: Partial<Shape>): Promise<Shape> =>
    shapeIn(await readDrawio(writeDrawio(changed(change))));
  await ['kubeService', 'cloudQueue', 'netRouter', 'rectangle'].reduce(async (before, shape) => {
    await before;
    const now = await again({ shape });
    expect(now.shape).toBe(shape);
  }, Promise.resolve());
  const { look } = shapeIn(diagram);
  const red = await again({ look: { ...look, stroke: '#cc0000' } });
  expect(red.look.stroke).toBe('#cc0000');
  expect(red.shape).toBe('cloudFunction');
});
test('a device that is not known is a rectangle, and keeps its name', async () => {
  const style = 'shape=mxgraph.networks2.icon;network2Icon=mxgraph.networks2.toString;';
  const diagram = await read(style);
  expect(formOf(shapeIn(diagram).shape)).toBe(formOf('rectangle'));
  expect(writeDrawio(diagram)).toContain(style);
});
test('a line ends beside the box, also where the picture is narrower', async () => {
  const tower = shapeIn(await read(styleOfNew('netTower')));
  const xs = (formOf(tower.shape).edge?.(80, 100, {}) ?? []).flatMap((move) =>
    move.by === 'close' ? [] : [move.to.x],
  );
  expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 80]);
});
