/** The web app manifest: what the browser tells the computer about the app when it is installed. okeru adds the icons. */
import type { FinishOptions } from '@okeru/okeru/finish';

import { HANDLED } from './src/format';
import { wordsIn } from './src/words';

export const manifest = {
  name: wordsIn('en').app,
  short_name: 'meguri',
  description: 'Draws diagrams, and opens and saves .megu and .drawio files',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#5b5bd6',
  // Each file in a window of its own, also when several are opened at once
  file_handlers: [{ action: './', accept: HANDLED, launch_type: 'multiple-clients' }],
  launch_handler: { client_mode: 'navigate-new' },
} satisfies FinishOptions['manifest'];
