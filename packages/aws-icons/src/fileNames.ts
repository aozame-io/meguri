/**
 * What the icons are called in `.drawio` files, after `mxgraph.aws4.`. Most names there are the short name of the service,
 * or of the thing that belongs to it: `s3`, `api_gateway`, `nat_gateway`. A name that could mean several is left out, and
 * so is one that stands for a service with another logo today.
 */
import type { SetPart } from '@meguri-dev/core';

type InFiles = SetPart['inFiles'];
const START = 'mxgraph.aws4.';

/** Names that do not follow from what a service is called today, or would mean several. */
const OTHERS: Readonly<Record<string, readonly string[]>> = {
  'aurora-amazon-rds-instance': ['rds_instance'],
  'aurora-mysql-instance': ['mysql_db_instance', 'rds_mysql_instance'],
  'aurora-postgresql-instance': ['postgresql_instance', 'rds_postgresql_instance'],
  'cloudwatch-logs': ['logs'],
  'data-firehose': ['kinesis_data_firehose'],
  'directory-service-aws-managed-microsoft-ad': ['managed_ms_ad'],
  documentdb: ['documentdb_with_mongodb_compatibility'],
  'dynamodb-amazon-dynamodb-accelerator': ['dynamodb_accelerator'],
  efs: ['elastic_file_system'],
  'elastic-container-registry-image': ['container_registry_image'],
  'elemental-mediaconvert': ['mediaconvert'],
  'fsx-for-wfs': ['fsx_for_windows_file_server'],
  'iam-identity-center': ['single_sign_on'],
  'iot-greengrass': ['greengrass'],
  'lambda-lambda-function': ['lambda_function'],
  'managed-streaming-for-apache-kafka': ['managed_streaming_for_kafka', 'msk'],
  memorydb: ['memorydb_for_redis'],
  'outposts-family': ['outposts'],
  privatelink: ['vpc_privatelink'],
  'rds-proxy-instance': ['rds_proxy'],
  'route-53-hosted-zone': ['hosted_zone'],
  // There it is the one for machine learning, which got a longer name when another service took this one over
  'sagemaker-ai': ['sagemaker'],
  'sagemaker-ai-model': ['sagemaker_model'],
  'sagemaker-ai-notebook': ['sagemaker_notebook'],
  'sagemaker-ai-train': ['sagemaker_train'],
  'simple-notification-service-topic': ['topic'],
  'simple-storage-service-glacier': ['glacier'],
  'simple-storage-service-s3-intelligent-tiering': ['intelligent_tiering'],
  'simple-storage-service-s3-standard-ia': ['standard_ia'],
  'virtual-private-cloud': ['vpc'],
  'vpc-endpoints': ['endpoints'],
  'vpc-peering-connection': ['peering', 'peering_connection'],
  'x-ray': ['xray'],
};

/** Colors that AWS had in earlier years, for the same icons. Whoever has one of them did not choose it. */
const EARLIER = (
  '#d05c17 #d45b07 #d86613 #277116 #3f8624 #248814 #116d5b #3334b9 #2e27ad #2e73b8 #5a30b5 #4d27aa #c7131f #bf0816 ' +
  '#bc1356 #b0084d #cc2264 #f78e04 #f58536 #60a337 #4d72f3 #945df2 #f54749 #f34482 #4ab29a ' +
  '#232f3e #232f3d #1e262e'
).split(' ');
/** What is after a name that got a new picture there. */
const AGAIN = ['2', '_2', '_3'];
/** They are in many pictures beside the color of the service. */
const PLAIN = new Set(['#ffffff', '#879196']);

const underlined = (name: string): string =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z\d]+/gu, '_')
    .replaceAll(/^_|_$/gu, '');

type Icons = Readonly<Record<string, { readonly body: string }>>;
/** The names and colors that each of them has in files. */
export function inFiles(
  icons: Icons,
  called: Readonly<Record<string, string>>,
): ReadonlyMap<string, InFiles> {
  const keys = Object.keys(icons).filter((key) => !key.endsWith('-dark'));
  const taken = new Set(Object.values(OTHERS).flat());
  /** By its key, its whole name, and for what belongs to a service, the name without that. */
  const namesOf = (key: string): string[] => {
    const name = (called[key] ?? key).replace(/^(?:Amazon|AWS) /u, '');
    const own = [underlined(key), underlined(name), underlined(name.replace(/^.*?: /u, ''))];
    return [...new Set(own)].filter((one) => !taken.has(one));
  };
  const owners = Map.groupBy(
    keys.flatMap((key) => namesOf(key).map((name) => ({ key, name }))),
    ({ name }) => name,
  );
  const isIts = (key: string, name: string): boolean =>
    underlined(key) === name ||
    (owners.get(name)?.length === 1 && !Object.hasOwn(icons, name.replaceAll('_', '-')));
  return new Map(
    keys.map((key) => {
      const names = [...namesOf(key).filter((name) => isIts(key, name)), ...(OTHERS[key] ?? [])];
      const all = ['', ...AGAIN]
        .flatMap((end) => names.map((name) => name + end))
        .filter((name) => names.includes(name) || !owners.has(name));
      const colors = (icons[key]?.body.match(/#[\da-f]{6}/giu) ?? [])
        .map((color) => color.toLowerCase())
        .filter((color) => !PLAIN.has(color));
      return [
        key,
        {
          names: [...new Set(all)].map((name) => START + name),
          colors: [...new Set([...colors, ...EARLIER])],
        },
      ];
    }),
  );
}

type Edge = readonly [names: string, colors: string];
/** The pictures in the corner of a frame, and the colors of its edge. Two kinds of subnets have the same name there. */
const FRAMES: Readonly<Record<string, Edge>> = {
  'frame-cloud': ['aws_cloud aws_cloud_alt', '#232f3e #232f3d #242f3e'],
  'frame-account': ['account', '#e7157b #cd2264 #232f3e'],
  'frame-region': ['region', '#00a4a6 #147eba'],
  'frame-vpc': ['vpc vpc2', '#8c4fff #248814 #7aa116'],
  'frame-public': ['security_group public_subnet', '#7aa116 #248814'],
  'frame-private': ['security_group private_subnet', '#00a4a6 #147eba'],
  'frame-scaling': ['auto_scaling_group', '#ed7100 #d86613'],
  'frame-instance': ['ec2_instance_contents', '#ed7100 #d86613'],
  'frame-beanstalk': ['elastic_beanstalk', '#ed7100 #d86613'],
  'frame-spot': ['spot_fleet', '#ed7100 #d86613'],
  'frame-steps': ['aws_step_functions_workflow', '#e7157b #cd2264'],
  'frame-office': ['corporate_data_center', '#7d8998 #5a6c86'],
  'frame-server': ['on_premise', '#7d8998 #5a6c86'],
};
export function frameInFiles(id: string): InFiles {
  const [names, colors] = FRAMES[id] ?? [];
  if (names === undefined || colors === undefined) return undefined;
  return {
    names: names.split(' ').map((name) => `${START}group_${name}`),
    colors: colors.split(' '),
  };
}
