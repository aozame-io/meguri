import type { Look } from '../model';
/**
 * What the icons of cloud services in `.drawio` files are for. The icons belong to their providers and are not in core: one
 * of our own pictures, for the same kind of thing, stands in their place, and the name in the file stays.
 * An app can bring the ones of a provider (../logos.ts).
 */
import { CLOUD_DEVICES } from '../shapes/cloudForms';
import type { CLUSTER_DEVICES } from '../shapes/clusterForms';
import { parseStyle, patchStyle, type StyleMap } from './style';

type Ours = keyof typeof CLOUD_DEVICES | keyof typeof CLUSTER_DEVICES;

/** The short names of the kinds of Kubernetes. */
const KUBERNETES: Readonly<Record<string, Ours>> = {
  api: 'cloudApi',
  cm: 'kubeConfig',
  crb: 'kubeAccount',
  crd: 'kubeConfig',
  cronjob: 'kubeCronJob',
  c_role: 'kubeAccount',
  deploy: 'kubeDeployment',
  ds: 'kubeDaemon',
  ep: 'kubeService',
  etcd: 'kubeVolume',
  group: 'kubeAccount',
  hpa: 'kubeScaler',
  ing: 'kubeIngress',
  job: 'kubeJob',
  master: 'kubeNode',
  control_plane: 'kubeNode',
  kubelet: 'kubeNode',
  netpol: 'kubeIngress',
  node: 'kubeNode',
  ns: 'kubeNamespace',
  pod: 'kubePod',
  pv: 'kubeVolume',
  pvc: 'kubeClaim',
  rb: 'kubeAccount',
  role: 'kubeAccount',
  rs: 'kubeReplicas',
  sa: 'kubeAccount',
  sc: 'kubeVolume',
  secret: 'kubeSecret',
  sts: 'kubeStateful',
  svc: 'kubeService',
  user: 'kubeAccount',
  vol: 'kubeVolume',
};

/** Words in the names of services, and the form for them. The first line that has a word of a name counts. */
const WORDS: readonly (readonly [form: string, words: string])[] = [
  ['cloudApi', 'api_gateway api_management apis endpoints appsync apigee'],
  [
    'netLoadBalancer',
    'load_balancer load_balancers load_balancing elb traffic_manager front_door front_doors',
  ],
  ['cloudRegistry', 'registry registries ecr artifact_registry'],
  ['cloudCluster', 'kubernetes eks ecs aks gke fargate clusters cluster service_fabric openshift'],
  [
    'cloudContainer',
    'container containers container_instances cloud_run app_runner container_apps',
  ],
  ['cloudFunction', 'lambda lambda_function function functions function_apps'],
  ['cloudCache', 'cache elasticache redis memorystore memorydb memcached'],
  [
    'cloudWarehouse',
    'redshift bigquery synapse_analytics warehouse data_warehouse data_warehouses athena data_lake lake_formation data_explorer_clusters',
  ],
  ['cloudArchive', 'glacier backup archive recovery_services_vaults'],
  [
    'cloudFiles',
    'elastic_file_system efs fsx filestore file_storage storage_azure_files netapp_files',
  ],
  ['cloudDisk', 'elastic_block_store ebs volume disk disks persistent_disk'],
  [
    'cloudBucket',
    's3 simple_storage_service bucket bucket_with_objects blob blob_block blob_storage cloud_storage storage storage_accounts object_storage',
  ],
  [
    'cylinder',
    'rds aurora dynamodb database databases sql sql_database sql_server cloud_sql cosmos_db cosmosdb spanner cloud_spanner firestore datastore cloud_datastore bigtable cloud_bigtable documentdb neptune mysql postgresql mariadb timestream table',
  ],
  ['cloudQueue', 'sqs simple_queue_service queue queues service_bus mq tasks cloud_tasks'],
  [
    'cloudTopic',
    'sns simple_notification_service topic topics pubsub cloud_pubsub event_grid event_grid_topics eventbridge event_hub event_hubs notification_hubs',
  ],
  [
    'cloudStream',
    'kinesis stream streams data_streams firehose dataflow cloud_dataflow stream_analytics_jobs msk managed_streaming_for_kafka kafka data_fusion glue data_factory data_factories',
  ],
  [
    'cloudWorkflow',
    'step_functions workflow workflows composer cloud_composer logic_apps batch swf',
  ],
  ['cloudCdn', 'cloudfront cdn cloud_cdn cdn_profiles global_accelerator'],
  ['cloudDns', 'route_53 dns cloud_dns dns_zones'],
  [
    'netFirewall',
    'waf firewall firewalls firewall_manager shield cloud_armor network_firewall security_group network_security_groups ddos_protection_plans',
  ],
  ['cloudVault', 'key_vaults key_vault secrets_manager secret_manager vault certificate_manager'],
  ['cloudKey', 'kms key_management_service key cloudhsm'],
  [
    'cloudIdentity',
    'iam identity_and_access_management cognito active_directory azure_active_directory entra_id identity managed_identities single_sign_on directory_service role cloud_iam',
  ],
  ['cloudLogs', 'cloudtrail logs log logging cloud_logging log_analytics_workspaces documents'],
  ['cloudAlert', 'alarm alerts alert guardduty'],
  [
    'cloudMetrics',
    'cloudwatch cloudwatch_2 monitor monitoring cloud_monitoring application_insights metrics quicksight looker analytics x_ray trace',
  ],
  ['cloudSchedule', 'scheduler cloud_scheduler schedule automation_accounts'],
  [
    'cloudPipeline',
    'codepipeline codebuild codedeploy cloud_build devops azure_devops pipelines cloudformation',
  ],
  [
    'cloudModel',
    'sagemaker machine_learning bedrock ai_platform vertexai vertex_ai cognitive_services rekognition comprehend azure_openai',
  ],
  ['cloudSensor', 'iot iot_core iot_hub iot_hubs sensor'],
  [
    'cloudGateway',
    'internet_gateway nat_gateway gateway vpn_gateway transit_gateway virtual_network_gateways application_gateways vpn endpoint private_link privatelink cloud_nat cloud_vpn nat expressroute_circuits direct_connect',
  ],
  [
    'cloudNetwork',
    'vpc virtual_private_cloud virtual_networks network subnet virtual_private_cloud_2',
  ],
  [
    'cloudMachine',
    'ec2 instance instances compute_engine virtual_machine virtual_machines compute vm vm_scale_sets auto_scaling auto_scaling2 lightsail outposts',
  ],
  [
    'netWebServer',
    'app_services app_service app_engine elastic_beanstalk amplify web_app static_apps',
  ],
  ['netUsers', 'users user_groups groups'],
  ['netUser', 'user client'],
  ['netMobile', 'mobile mobile_client device_farm'],
  ['netServer', 'traditional_server server servers'],
  ['cloud', 'internet internet_alt1 internet_alt2 cloud'],
];
const KNOWN = WORDS.map(([form, words]) => ({
  form,
  words: words.split(' ').map((word) => `_${word}_`),
}));
const PROVIDER =
  /^mxgraph\.(?:aws\d*[a-z]?|azure2?|mscae|gcp\d?|gcpicons|ibm\w*|alibaba_cloud|kubernetes)\./u;
const PICTURE =
  /^img\/lib\/(?:azure2?|mscae|ibm|allied_telesis|active_directory)\/(?:.*\/)?(?<name>[^/]+)\.(?:svg|png)$/u;
/** Those that are only a tile, and say in another key what is on it. */
const TILES = /\.(?:resourceIcon|productIcon|hexIcon|icon2?)$/u;

const wordsOf = (name: string): string =>
  `_${name
    .toLowerCase()
    .replaceAll(/[^a-z\d]+/gu, '_')
    .replaceAll(/^_|_$/gu, '')}_`;
function formOf(name: string): string | undefined {
  const words = wordsOf(name);
  return KNOWN.find((one) => one.words.some((word) => words.includes(word)))?.form;
}

/** What the picture in a style is called, when it is one of the cloud libraries. */
const pictured = (style: StyleMap): string | undefined =>
  PICTURE.exec(style.get('image') ?? '')?.groups?.['name'];

/** The form of ours for a service of a cloud; nothing when the shape is none, or for something that we do not know. */
export function cloudFor(shape: string, style: StyleMap): string | undefined {
  if (shape === 'image') {
    const name = pictured(style);
    return name === undefined ? undefined : formOf(name);
  }
  if (!PROVIDER.test(shape)) return undefined;
  const isTile = TILES.test(shape);
  const icon = isTile
    ? (style.get(shape.endsWith('.resourceIcon') ? 'resIcon' : 'prIcon') ?? '')
    : shape;
  const name = icon.replace(PROVIDER, '');
  if (shape.startsWith('mxgraph.kubernetes.'))
    return Object.hasOwn(KUBERNETES, name) ? KUBERNETES[name] : undefined;
  // What is around other things is no icon
  return name.startsWith('group') ? undefined : formOf(name);
}

const FILL = '#e8eef8';
const STROKE = '#3b5b8c';
/** Whether a line has the color that it was read with: no one chose another one for it. */
export const isOwnStroke = (stroke: string | undefined): boolean =>
  stroke === undefined || [STROKE, '#ffffff'].includes(stroke.toLowerCase());
/** Somebody chose the colors here, so they mean what they say, also where they say none. */
const CHOSEN = 'meguriOwnColors';
/** A color that our picture has and the icon does not say: white lines are meant for the icon, and would not be seen. */
export function cloudColor(style: StyleMap, key: string): string | undefined {
  if (key !== 'strokeColor' && key !== 'fillColor') return undefined;
  if (style.get(CHOSEN) === '1') return undefined;
  const shape = style.get('shape') ?? (pictured(style) === undefined ? '' : 'image');
  if (cloudFor(shape, style) === undefined) return undefined;
  const own = style.get(key)?.toLowerCase();
  const isSeen = own !== undefined && own !== 'none' && (key === 'fillColor' || own !== '#ffffff');
  return isSeen ? undefined : key === 'fillColor' ? FILL : STROKE;
}

/** The style with a word about its colors, when they would be read as others than these. */
export function withOwnColors(
  style: string,
  { fill, stroke }: Pick<Look, 'fill' | 'stroke'>,
): string {
  const own = parseStyle(style);
  const [toFill, toStroke] = [cloudColor(own, 'fillColor'), cloudColor(own, 'strokeColor')];
  const isRight =
    (toFill === undefined || toFill === fill) && (toStroke === undefined || toStroke === stroke);
  return isRight
    ? style
    : patchStyle(style, {
        fillColor: fill ?? 'none',
        strokeColor: stroke ?? 'none',
        [CHOSEN]: '1',
      });
}

/** The names that new ones are written with: those of Kubernetes where there are such, and else our own. */
const TILE_NAMES: Readonly<Record<keyof typeof CLUSTER_DEVICES, string>> = {
  kubePod: 'pod',
  kubeDeployment: 'deploy',
  kubeReplicas: 'rs',
  kubeStateful: 'sts',
  kubeDaemon: 'ds',
  kubeJob: 'job',
  kubeCronJob: 'cronjob',
  kubeService: 'svc',
  kubeIngress: 'ing',
  kubeConfig: 'cm',
  kubeSecret: 'secret',
  kubeVolume: 'pv',
  kubeClaim: 'pvc',
  kubeNode: 'node',
  kubeNamespace: 'ns',
  kubeScaler: 'hpa',
  kubeAccount: 'sa',
};
const LOOK = `html=1;verticalLabelPosition=bottom;verticalAlign=top;outlineConnect=0;fillColor=${FILL};strokeColor=${STROKE};strokeWidth=2;`;
export const CLOUD_STYLES: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.keys(CLOUD_DEVICES).map((form) => [form, `shape=${form};${LOOK}`])),
  ...Object.fromEntries(
    Object.entries(TILE_NAMES).map(([form, name]) => [
      form,
      `shape=mxgraph.kubernetes.icon;prIcon=${name};${LOOK}`,
    ]),
  ),
};
