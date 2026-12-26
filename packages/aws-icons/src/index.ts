/**
 * The logos of AWS for the editor: `<DiagramEditor iconSets={[aws]} />`. The pictures are about 800 KB on their way, so
 * they are loaded when the reader first looks into them.
 */
import type { IconSet } from '@meguri-dev/core';

export const aws: IconSet = {
  name: 'AWS',
  inFiles: 'mxgraph.aws4.',
  async read(locale) {
    const { readAws } = await import('./read');
    return readAws(locale);
  },
  credit: {
    text: 'AWS Architecture Icons © Amazon Web Services, CC BY-ND 2.0',
    href: 'https://github.com/awslabs/aws-icons-for-plantuml',
  },
};
