/** The names of the shapes for clouds and clusters in each language, and words that each is found by in all of them. */
import { CIRCUIT_SHAPES, LEAN_SHAPES, PLAN_SHAPES, SIGN_KINDS, type Row } from './signWords';
import type { ShapeWords } from './words';

/** In the order of the list: the most used first. The names of services are only there to find the shape. */
export const CLOUD_SHAPES: Readonly<Record<string, Row>> = {
  cloudMachine: ['Virtual machine', '仮想マシン', '虚拟机', 'instance compute vm ec2'],
  cloudFunction: ['Function', '関数', '函数', 'serverless lambda faas'],
  cloudContainer: ['Software container', 'ソフトウェアコンテナ', '软件容器', 'docker'],
  cloudCluster: ['Cluster', 'クラスター', '集群', 'kubernetes ecs eks aks gke'],
  cloudRegistry: ['Image registry', 'イメージの置き場', '镜像仓库', 'container docker ecr'],
  cloudBucket: ['Object storage', 'オブジェクトストレージ', '对象存储', 'bucket s3 blob'],
  cloudDisk: ['Disk', 'ディスク', '磁盘', 'block storage volume ebs'],
  cloudFiles: ['File storage', 'ファイルストレージ', '文件存储', 'nfs efs'],
  cloudArchive: ['Archive', 'アーカイブ', '归档', 'backup glacier'],
  cloudCache: ['Cache', 'キャッシュ', '缓存', 'redis memcached'],
  cloudWarehouse: [
    'Data warehouse',
    'データウェアハウス',
    '数据仓库',
    'bigquery redshift analytics',
  ],
  cloudQueue: ['Queue', 'キュー', '队列', 'message sqs'],
  cloudTopic: ['Topic', 'トピック', '主题', 'publish subscribe pubsub sns event notification'],
  cloudStream: ['Stream', 'ストリーム', '数据流', 'kafka kinesis event'],
  cloudApi: ['API', 'API', 'API', 'endpoint rest graphql gateway'],
  cloudGateway: ['Gateway', 'ゲートウェイ', '网关', 'nat vpn internet api'],
  cloudNetwork: ['Virtual network', '仮想ネットワーク', '虚拟网络', 'vpc vnet subnet'],
  cloudCdn: ['Content delivery', 'コンテンツ配信', '内容分发', 'cdn edge cloudfront'],
  cloudDns: ['Name service', 'ネームサービス', '域名服务', 'dns domain route'],
  cloudIdentity: ['Identity', '認証', '身份', 'iam login sign-in directory cognito'],
  cloudKey: ['Key', '鍵', '密钥', 'kms encryption'],
  cloudVault: ['Vault', '金庫', '保管库', 'secret certificate'],
  cloudMetrics: ['Metrics', '監視', '监控', 'monitoring dashboard cloudwatch chart'],
  cloudLogs: ['Logs', 'ログ', '日志', 'audit'],
  cloudAlert: ['Alert', '通知のベル', '告警', 'alarm bell'],
  cloudSchedule: ['Schedule', 'スケジュール', '定时', 'timer clock cron'],
  cloudWorkflow: ['Workflow', 'ワークフロー', '工作流', 'orchestration step functions'],
  cloudPipeline: ['Pipeline', 'パイプライン', '流水线', 'ci cd build deploy'],
  cloudModel: ['Machine learning', '機械学習', '机器学习', 'model neural network ai'],
  cloudSensor: ['Sensor', 'センサー', '传感器', 'iot device'],
};
export const CLUSTER_SHAPES: Readonly<Record<string, Row>> = {
  kubePod: ['Pod', 'Pod', 'Pod', 'container'],
  kubeDeployment: ['Deployment', 'Deployment', 'Deployment', 'deploy rollout'],
  kubeService: ['Service', 'Service', 'Service', 'svc'],
  kubeIngress: ['Ingress', 'Ingress', 'Ingress', 'ing gateway'],
  kubeReplicas: ['ReplicaSet', 'ReplicaSet', 'ReplicaSet', 'rs'],
  kubeStateful: ['StatefulSet', 'StatefulSet', 'StatefulSet', 'sts'],
  kubeDaemon: ['DaemonSet', 'DaemonSet', 'DaemonSet', 'ds'],
  kubeJob: ['Job', 'Job', 'Job', 'batch'],
  kubeCronJob: ['CronJob', 'CronJob', 'CronJob', 'batch schedule timer'],
  kubeConfig: ['ConfigMap', 'ConfigMap', 'ConfigMap', 'cm settings'],
  kubeSecret: ['Secret', 'Secret', 'Secret', 'lock'],
  kubeVolume: ['PersistentVolume', 'PersistentVolume', 'PersistentVolume', 'pv storage'],
  kubeClaim: [
    'PersistentVolumeClaim',
    'PersistentVolumeClaim',
    'PersistentVolumeClaim',
    'pvc storage',
  ],
  kubeScaler: [
    'HorizontalPodAutoscaler',
    'HorizontalPodAutoscaler',
    'HorizontalPodAutoscaler',
    'hpa scale',
  ],
  kubeNode: ['Node', 'Node', 'Node', 'worker server'],
  kubeNamespace: ['Namespace', 'Namespace', 'Namespace', 'ns'],
  kubeAccount: ['ServiceAccount', 'ServiceAccount', 'ServiceAccount', 'sa role user'],
};
/** The kinds of the list that these shapes stand in. */
export const ICON_KINDS = [
  ['cloud', Object.keys(CLOUD_SHAPES)],
  ['cluster', Object.keys(CLUSTER_SHAPES)],
  ...SIGN_KINDS,
] as const;
const LANGUAGES = { en: 0, ja: 1, zh: 2 } as const;
const all = Object.entries({
  ...CLOUD_SHAPES,
  ...CLUSTER_SHAPES,
  ...PLAN_SHAPES,
  ...CIRCUIT_SHAPES,
  ...LEAN_SHAPES,
});
export const cloudNames = (language: keyof typeof LANGUAGES): ShapeWords =>
  Object.fromEntries(all.map(([shape, row]) => [shape, row[LANGUAGES[language]]]));
const usesOf = (shapes: Readonly<Record<string, Row>>, more: string): ShapeWords =>
  Object.fromEntries(Object.entries(shapes).map(([shape, row]) => [shape, `${more} ${row[3]}`]));
export const CLOUD_USES: ShapeWords = {
  ...usesOf(CLOUD_SHAPES, 'cloud'),
  ...usesOf(CLUSTER_SHAPES, 'kubernetes k8s'),
  ...usesOf(PLAN_SHAPES, 'floor plan'),
  ...usesOf(CIRCUIT_SHAPES, 'circuit electrical'),
  ...usesOf(LEAN_SHAPES, 'value stream lean'),
};
