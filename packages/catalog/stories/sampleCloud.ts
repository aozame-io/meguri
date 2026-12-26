/** A shop that runs in a cloud, and the cluster behind it, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const BELOW = 'html=1;verticalLabelPosition=bottom;verticalAlign=top;strokeWidth=2;';
const BLUE = 'fillColor=#e8eef8;strokeColor=#3b5b8c;';
const GREEN = 'fillColor=#e3f3e8;strokeColor=#2f7a4d;';
const ORANGE = 'fillColor=#fdebd8;strokeColor=#b5651d;';
const part = (id: string, text: string, style: string, x: number, y: number): string =>
  `<mxCell id="${id}" value="${text}" style="${BELOW}${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="60" height="60" as="geometry"/></mxCell>`;
const line = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
const kube = (icon: string): string => `shape=mxgraph.kubernetes.icon;prIcon=${icon};${GREEN}`;

export const shopInCloud: Diagram = await readDrawio(
  `<mxfile><diagram id="c" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    '<mxCell id="cluster" value="Cluster" style="rounded=1;arcSize=4;html=1;verticalAlign=top;align=left;spacingLeft=8;fillColor=none;strokeColor=#2f7a4d;dashed=1;" vertex="1" parent="1"><mxGeometry x="280" y="20" width="370" height="250" as="geometry"/></mxCell>',
    part('cdn', 'Pages', `shape=cloudCdn;${BLUE}`, 0, 60),
    part('api', 'API', `shape=cloudApi;${BLUE}`, 150, 60),
    part('ingress', 'Ingress', kube('ing'), 310, 60),
    part('service', 'Orders', kube('svc'), 440, 60),
    part('pod', 'Order pods', kube('deploy'), 560, 60),
    part('job', 'Every night', kube('cronjob'), 440, 170),
    part('function', 'Resize pictures', `shape=cloudFunction;${ORANGE}`, 150, 200),
    part('pictures', 'Pictures', `shape=cloudBucket;${ORANGE}`, 0, 200),
    part('queue', 'Mails', `shape=cloudQueue;${BLUE}`, 720, 60),
    part('orders', 'Order data', `shape=cloudWarehouse;${BLUE}`, 720, 170),
    ...[
      ['cdn', 'api'],
      ['api', 'ingress'],
      ['ingress', 'service'],
      ['service', 'pod'],
      ['pod', 'queue'],
      ['job', 'orders'],
      ['pictures', 'function'],
    ].map(([from = '', to = '']) => line(from, to)),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
