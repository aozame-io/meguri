/** A site on AWS as draw.io writes it, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Box = readonly [x: number, y: number, width?: number, height?: number];
const vertex = (id: string, text: string, style: string, box: Box): string => {
  const [x, y, width = 78, height = width] = box;
  return `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
};
const BELOW =
  'outlineConnect=0;fontColor=#232F3E;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;aspect=fixed;';
/** A tile, as the services have. */
const tile = (name: string, color: string): string =>
  `${BELOW}fillColor=${color};strokeColor=#ffffff;shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${name};`;
const sign = (name: string, color: string): string =>
  `${BELOW}fillColor=${color};strokeColor=none;shape=mxgraph.aws4.${name};`;
const group = (name: string, stroke: string, fill = 'none'): string =>
  `outlineConnect=0;html=1;whiteSpace=wrap;container=1;pointerEvents=0;collapsible=0;shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_${name};strokeColor=${stroke};fillColor=${fill};verticalAlign=top;align=left;spacingLeft=30;fontColor=${stroke};`;
const line = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const siteOnAws: Diagram = await readDrawio(
  `<mxfile><diagram id="a" name="Site"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    vertex('cloud', 'AWS Cloud', group('aws_cloud_alt', '#232F3E'), [140, 0, 700, 420]),
    vertex('vpc', 'VPC', group('vpc2', '#8C4FFF'), [350, 40, 300, 360]),
    vertex(
      'public',
      'Public subnet',
      group('security_group', '#7AA116', '#F2F6E8'),
      [370, 80, 260, 130],
    ),
    vertex(
      'private',
      'Private subnet',
      group('security_group', '#00A4A6', '#E6F6F7'),
      [370, 240, 260, 130],
    ),
    vertex('users', 'Users', sign('users', '#232F3D'), [0, 111]),
    vertex('cdn', 'CloudFront', tile('cloudfront', '#8C4FFF'), [200, 111]),
    vertex(
      'balancer',
      'Load balancer',
      sign('application_load_balancer', '#8C4FFF'),
      [470, 120, 60],
    ),
    vertex('server', 'EC2', tile('ec2', '#ED7100'), [390, 275, 60]),
    vertex('data', 'RDS', tile('rds', '#C925D1'), [550, 275, 60]),
    vertex('files', 'S3', tile('s3', '#7AA116'), [710, 20]),
    vertex('function', 'Resize pictures', tile('lambda', '#d11f1f'), [710, 150]),
    vertex('report', 'QuickSight', tile('quicksight', '#8C4FFF'), [710, 280]),
    ...[
      ['users', 'cdn'],
      ['cdn', 'balancer'],
      ['balancer', 'server'],
      ['server', 'data'],
      ['files', 'function'],
      ['data', 'report'],
    ].map(([from = '', to = '']) => line(from, to)),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
