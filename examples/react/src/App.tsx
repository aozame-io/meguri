import { UiProvider } from '@soroe/ui/react';

import Plan from './Plan';

export default function App() {
  return (
    <UiProvider theme="system">
      <Plan />
    </UiProvider>
  );
}
