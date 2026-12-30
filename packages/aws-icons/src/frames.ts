/** What goes around the icons. The colors and the kinds of edges are those of AWS, as is the picture in the corner. */
import type { Color } from '@meguri-dev/core';
type Names = readonly [en: string, ja: string, zh: string];
export type Frame = {
  readonly names: Names;
  /** The name of the picture in the corner. */
  readonly icon?: string;
  readonly color: Color;
  readonly edge?: 'dashed' | 'dotted';
  readonly size: readonly [width: number, height: number];
  readonly uses?: string;
};

/** Of AWS: the color of what is no service, and those for each kind of them. */
export const SQUID = '#232f3e';
const [COSMOS, TEAL, GALAXY, ENDOR, MARS, SMILE, GRAY] = [
  '#e7157b',
  '#00a4a6',
  '#8c4fff',
  '#7aa116',
  '#dd344c',
  '#ed7100',
  '#7d8998',
] as const;

/** From the outside to the inside. */
export const FRAMES: Readonly<Record<string, Frame>> = {
  'frame-cloud': {
    names: ['AWS Cloud', 'AWS クラウド', 'AWS 云'],
    icon: 'aws-cloud',
    color: SQUID,
    size: [720, 480],
  },
  'frame-account': {
    names: ['AWS account', 'AWS アカウント', 'AWS 账户'],
    icon: 'aws-account',
    color: COSMOS,
    size: [680, 440],
  },
  'frame-region': {
    names: ['Region', 'リージョン', '区域'],
    icon: 'region',
    color: TEAL,
    edge: 'dotted',
    size: [640, 400],
  },
  'frame-vpc': {
    names: ['VPC', 'VPC', 'VPC'],
    icon: 'vpc',
    color: GALAXY,
    size: [560, 320],
    uses: 'Virtual private cloud network ネットワーク 网络',
  },
  'frame-zone': {
    names: ['Availability Zone', 'アベイラビリティーゾーン', '可用区'],
    color: TEAL,
    edge: 'dashed',
    size: [240, 280],
    uses: 'az',
  },
  'frame-public': {
    names: ['Public subnet', 'パブリックサブネット', '公有子网'],
    icon: 'public-subnet',
    color: ENDOR,
    size: [200, 140],
  },
  'frame-private': {
    names: ['Private subnet', 'プライベートサブネット', '私有子网'],
    icon: 'private-subnet',
    color: TEAL,
    size: [200, 140],
  },
  'frame-security': {
    names: ['Security group', 'セキュリティグループ', '安全组'],
    color: MARS,
    size: [160, 130],
    uses: 'sg',
  },
  'frame-scaling': {
    names: ['Auto Scaling group', 'Auto Scaling グループ', 'Auto Scaling 组'],
    icon: 'auto-scaling-group',
    color: SMILE,
    edge: 'dashed',
    size: [360, 140],
    uses: 'asg オートスケーリング 自动扩缩',
  },
  'frame-instance': {
    names: ['EC2 instance contents', 'EC2 インスタンスの中身', 'EC2 实例内容'],
    icon: 'ec2-instance-contents',
    color: SMILE,
    size: [200, 140],
  },
  'frame-beanstalk': {
    names: ['Elastic Beanstalk container', 'Elastic Beanstalk コンテナ', 'Elastic Beanstalk 容器'],
    icon: 'elastic-beanstalk-container',
    color: SMILE,
    size: [280, 140],
  },
  'frame-spot': {
    names: ['Spot Fleet', 'スポットフリート', 'Spot 实例集'],
    icon: 'spot-fleet',
    color: SMILE,
    size: [280, 140],
  },
  'frame-steps': {
    names: [
      'AWS Step Functions workflow',
      'Step Functions のワークフロー',
      'Step Functions 工作流',
    ],
    icon: 'step-functions-workflow',
    color: COSMOS,
    size: [360, 200],
  },
  'frame-office': {
    names: ['Corporate data center', '自社のデータセンター', '企业数据中心'],
    icon: 'corporate-data-center',
    color: GRAY,
    size: [240, 200],
    uses: 'on-premises オンプレミス 本地',
  },
  'frame-server': {
    names: ['Server contents', 'サーバーの中身', '服务器内容'],
    icon: 'server-contents',
    color: GRAY,
    size: [200, 140],
  },
  'frame-any': {
    names: ['Group', 'グループ', '分组'],
    color: GRAY,
    edge: 'dashed',
    size: [240, 160],
  },
};
