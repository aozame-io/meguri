/** Common architectures to begin with. The names of the services stay as they are in every language. */
import type { SetPlan } from '@meguri-dev/core';

type Names = readonly [en: string, ja: string, zh: string];
export type Plan = {
  readonly names: Names;
  readonly uses: string;
  readonly draw: (say: (...names: Names) => string) => Pick<SetPlan, 'things' | 'lines'>;
};

const ALB = 'elastic-load-balancing-application-load-balancer';

export const PLANS: Readonly<Record<string, Plan>> = {
  'plan-servers': {
    names: [
      'Web application in two zones',
      '2 つのゾーンに置く Web アプリ',
      '部署在两个可用区的 Web 应用',
    ],
    uses: 'three tier 3 層 三层 alb ec2 rds multi-az vpc subnet サブネット 子网',
    draw: (say) => ({
      things: [
        { of: 'users', x: 0, y: 275 },
        { of: 'frame-cloud', x: 120, y: 0, width: 860, height: 620 },
        { of: 'frame-region', in: 'frame-cloud', x: 20, y: 50, width: 820, height: 550 },
        { of: 'frame-vpc', in: 'frame-region', x: 20, y: 50, width: 780, height: 480 },
        { of: ALB, in: 'frame-vpc', x: 60, y: 175 },
        ...['a', 'c'].flatMap((zone, i) => [
          {
            of: 'frame-zone',
            id: `zone-${zone}`,
            in: 'frame-vpc',
            x: 220,
            y: 40 + i * 220,
            width: 540,
            height: 200,
          },
          { of: 'frame-private', id: `app-${zone}`, in: `zone-${zone}`, x: 20, y: 40 },
          { of: 'ec2', id: `ec2-${zone}`, in: `app-${zone}`, x: 70, y: 50 },
          { of: 'frame-private', id: `data-${zone}`, in: `zone-${zone}`, x: 320, y: 40 },
          {
            of: 'rds',
            id: `rds-${zone}`,
            in: `data-${zone}`,
            x: 110,
            y: 50,
            label:
              i === 0
                ? say('RDS (primary)', 'RDS（主）', 'RDS（主）')
                : say('RDS (standby)', 'RDS（予備）', 'RDS（备用）'),
          },
        ]),
      ],
      lines: [
        { from: 'users', to: ALB },
        { from: ALB, to: 'ec2-a' },
        { from: ALB, to: 'ec2-c' },
        { from: 'ec2-a', to: 'rds-a' },
        { from: 'ec2-c', to: 'rds-a' },
        { from: 'rds-a', to: 'rds-c', sides: ['right', 'right'] },
      ],
    }),
  },
  'plan-containers': {
    names: ['Containers on Fargate', 'Fargate で動かすコンテナ', '在 Fargate 上运行的容器'],
    uses: 'ecs ecr alb aurora docker vpc',
    draw: () => ({
      things: [
        { of: 'users', x: 0, y: 320 },
        { of: 'frame-cloud', x: 120, y: 0, width: 880, height: 460 },
        { of: 'frame-vpc', in: 'frame-cloud', x: 20, y: 210, width: 840, height: 230 },
        { of: 'frame-public', in: 'frame-vpc', x: 20, y: 50, width: 220, height: 160 },
        { of: ALB, in: 'frame-public', x: 80, y: 60 },
        { of: 'frame-private', id: 'app', in: 'frame-vpc', x: 290, y: 50, width: 260, height: 160 },
        { of: 'fargate', in: 'app', x: 180, y: 60 },
        {
          of: 'frame-private',
          id: 'data',
          in: 'frame-vpc',
          x: 600,
          y: 50,
          width: 220,
          height: 160,
        },
        { of: 'aurora', in: 'data', x: 80, y: 60 },
        { of: 'elastic-container-registry', in: 'frame-cloud', x: 210, y: 70 },
      ],
      lines: [
        { from: 'users', to: ALB },
        { from: ALB, to: 'fargate' },
        { from: 'fargate', to: 'aurora' },
        { from: 'elastic-container-registry', to: 'fargate', sides: ['right', 'top'] },
      ],
    }),
  },
  'plan-serverless': {
    names: ['API without servers', 'サーバーレスの API', '无服务器 API'],
    uses: 'serverless api gateway lambda dynamodb cognito サーバーレス',
    draw: () => ({
      things: [
        { of: 'client', x: 0, y: 210 },
        { of: 'frame-cloud', x: 120, y: 0, width: 640, height: 340 },
        { of: 'cognito', in: 'frame-cloud', x: 180, y: 60 },
        { of: 'api-gateway', in: 'frame-cloud', x: 80, y: 210 },
        { of: 'lambda', in: 'frame-cloud', x: 290, y: 210 },
        { of: 'dynamodb', in: 'frame-cloud', x: 500, y: 210 },
        { of: 'cloudwatch', in: 'frame-cloud', x: 395, y: 60 },
      ],
      lines: [
        { from: 'client', to: 'api-gateway' },
        { from: 'api-gateway', to: 'cognito', sides: ['top', 'left'] },
        { from: 'api-gateway', to: 'lambda' },
        { from: 'lambda', to: 'dynamodb' },
        { from: 'lambda', to: 'cloudwatch', sides: ['top', 'left'] },
      ],
    }),
  },
  'plan-site': {
    names: ['Static website', '静的な Web サイト', '静态网站'],
    uses: 's3 cloudfront route 53 waf cdn',
    draw: () => ({
      things: [
        { of: 'users', x: 0, y: 210 },
        { of: 'frame-cloud', x: 120, y: 0, width: 600, height: 340 },
        { of: 'route-53', in: 'frame-cloud', x: 80, y: 60 },
        { of: 'cloudfront', in: 'frame-cloud', x: 230, y: 210 },
        { of: 'waf', in: 'frame-cloud', x: 340, y: 60 },
        { of: 'simple-storage-service', in: 'frame-cloud', x: 480, y: 210 },
      ],
      lines: [
        { from: 'users', to: 'route-53', text: 'DNS' },
        { from: 'users', to: 'cloudfront', text: 'HTTPS' },
        { from: 'cloudfront', to: 'waf', sides: ['top', 'left'] },
        { from: 'cloudfront', to: 'simple-storage-service' },
      ],
    }),
  },
  'plan-queue': {
    names: ['Work through a queue', 'キューを通す処理', '通过队列处理任务'],
    uses: 'sqs lambda event asynchronous 非同期 异步 イベント',
    draw: (say) => ({
      things: [
        { of: 'client', x: 0, y: 210 },
        { of: 'frame-cloud', x: 120, y: 0, width: 840, height: 340 },
        { of: 'api-gateway', in: 'frame-cloud', x: 80, y: 210 },
        { of: 'simple-queue-service', in: 'frame-cloud', x: 290, y: 210 },
        { of: 'lambda', in: 'frame-cloud', x: 500, y: 210 },
        { of: 'dynamodb', in: 'frame-cloud', x: 710, y: 210 },
        {
          of: 'simple-queue-service',
          id: 'failed',
          in: 'frame-cloud',
          x: 395,
          y: 60,
          label: say('Failed messages', '失敗したメッセージ', '失败的消息'),
        },
      ],
      lines: [
        { from: 'client', to: 'api-gateway' },
        { from: 'api-gateway', to: 'simple-queue-service' },
        { from: 'simple-queue-service', to: 'lambda' },
        { from: 'lambda', to: 'dynamodb' },
        { from: 'simple-queue-service', to: 'failed', sides: ['top', 'left'] },
      ],
    }),
  },
  'plan-lake': {
    names: ['Data lake', 'データレイク', '数据湖'],
    uses: 's3 firehose glue athena quicksight analytics 分析',
    draw: () => ({
      things: [
        { of: 'servers', x: 0, y: 210 },
        { of: 'frame-cloud', x: 120, y: 0, width: 840, height: 340 },
        { of: 'data-firehose', in: 'frame-cloud', x: 80, y: 210 },
        { of: 'simple-storage-service', in: 'frame-cloud', x: 290, y: 210 },
        { of: 'glue', in: 'frame-cloud', x: 395, y: 60 },
        { of: 'athena', in: 'frame-cloud', x: 500, y: 210 },
        { of: 'quick', in: 'frame-cloud', x: 710, y: 210 },
      ],
      lines: [
        { from: 'servers', to: 'data-firehose' },
        { from: 'data-firehose', to: 'simple-storage-service' },
        { from: 'glue', to: 'simple-storage-service', sides: ['left', 'top'] },
        { from: 'simple-storage-service', to: 'athena' },
        { from: 'athena', to: 'quick' },
      ],
    }),
  },
};
