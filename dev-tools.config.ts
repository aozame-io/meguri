/** `dev-tools`（@aozame/dev-tools）の、このリポジトリだけの設定。 */
import type { DevToolsConfig } from '@aozame/dev-tools';

export default {
  conventions: {
    license: 'MIT',
    except: [
      {
        rule: 'license',
        file: 'packages/aws-icons/package.json',
        why: '中の AWS のアイコンは CC BY-ND 2.0 で、MIT では配れない',
      },
    ],
  },
} satisfies DevToolsConfig;
