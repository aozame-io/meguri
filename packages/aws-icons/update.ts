/**
 * Takes the icons over from a clone of https://github.com/awslabs/aws-icons-for-plantuml:
 * `bun packages/aws-icons/update.ts <folder of the clone>`. AWS brings out new ones about four times a year.
 *
 * The pictures and their license are copied as they are: CC BY-ND does not allow changed ones. The names in the list are
 * read from the names of the files that AWS drew them in.
 */
import { join } from 'node:path';

const HERE = import.meta.dir;

/** Where the hyphens of a file name do not stand for spaces, or people know a service by a shorter name. */
const BETTER: readonly (readonly [string, string])[] = [
  ['Simple Storage Service Glacier', 'S3 Glacier'],
  ['Simple Storage Service', 'S3'],
  ['Simple Queue Service', 'SQS'],
  ['Simple Notification Service', 'SNS'],
  ['Simple Email Service', 'SES'],
  ['Elastic Container Service', 'ECS'],
  ['Elastic Kubernetes Service', 'EKS'],
  ['Elastic Container Registry', 'ECR'],
  ['Elastic Block Store', 'EBS'],
  ['Virtual Private Cloud', 'VPC'],
  ['AWS Identity and Access Management', 'AWS IAM'],
  ['AWS Identity Access Management', 'AWS IAM'],
  ['Key Management Service', 'KMS'],
  ['Site to Site', 'Site-to-Site'],
  ['X Ray', 'X-Ray'],
  ['Training Certification', 'Training and Certification'],
  ['CopiIoT', 'Copilot'],
  ['Aternate', 'alternate'],
];

type Icon = { Source?: string; Target2?: string };
type Config = { Categories: Record<string, { Icons?: readonly Icon[] }> };

/** `Res_Amazon-Simple-Storage-Service_Bucket_48.svg` → `Amazon S3: Bucket` */
export function nameFor(source: string): string {
  const [first = '', ...rest] = source
    .replace(/\.(?:png|svg)$/u, '')
    .replace(/^(?:Arch-Category|Arch|Res)_/u, '')
    .replace(/_(?:32|48|64)(?=_|$)/u, '')
    .replace(/_(?:Light|Dark)$/u, '')
    .split('_')
    .map((part) => part.replaceAll('-', ' ').trim());
  return BETTER.reduce(
    (name, [long, short]) => name.replace(long, short),
    [first, rest.join(' ')].filter(Boolean).join(': '),
  );
}

async function update(clone: string): Promise<void> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test of the names sees when the file has another form
  const config = Bun.YAML.parse(await Bun.file(join(clone, 'scripts/config.yml')).text()) as Config;
  const names = Object.values(config.Categories)
    .flatMap(({ Icons = [] }) => Icons)
    .flatMap(({ Source, Target2 }): [string, string][] =>
      Source === undefined || Target2 === undefined ? [] : [[Target2, nameFor(Source)]],
    );
  await Promise.all([
    Bun.write(
      join(HERE, 'icons/aws-icons-mermaid.json'),
      Bun.file(join(clone, 'dist/aws-icons-mermaid.json')),
    ),
    Bun.write(join(HERE, 'icons/LICENSE'), Bun.file(join(clone, 'LICENSE'))),
    Bun.write(
      join(HERE, 'src/names.json'),
      `${JSON.stringify(Object.fromEntries(names), null, 2)}\n`,
    ),
  ]);
}

if (import.meta.main) {
  const [clone] = process.argv.slice(2);
  if (clone === undefined) throw new Error('usage: bun packages/aws-icons/update.ts <folder>');
  await update(clone);
}
